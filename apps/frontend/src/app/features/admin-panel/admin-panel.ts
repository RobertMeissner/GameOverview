import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GamesService } from '../../services/games.service';
import { gameFlagsOf } from '../../domain/entities/GameFlags';
import { ScraperService } from '../../services/scraper.service';
import { AdminGameEntry } from '../../domain/entities/AdminGameEntry';
import { RescrapeResult, ScrapedGameInfo } from '../../domain/entities/ScrapedGameInfo';
import { forkJoin } from 'rxjs';

export type SortField = 'name' | 'rating' | 'steamAppId' | 'completeness';
export type SortDirection = 'asc' | 'desc';

@Component({
  selector: 'app-admin-panel',
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './admin-panel.html',
  styleUrl: './admin-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPanel implements OnInit {
  private gamesService = inject(GamesService);
  private scraperService = inject(ScraperService);
  private destroyRef = inject(DestroyRef);

  constructor() {
    // Reset to first page when filters change
    effect(
      () => {
        // Track filter signals
        this.filterMissingAppId();
        this.filterMissingStoreIds();
        this.filterNameMismatch();
        this.filterScrapeFailed();
        this.searchName();
        // Reset pagination (untracked to avoid infinite loop)
        this.currentPage.set(0);
      },
      { allowSignalWrites: true },
    );
  }

  ngOnInit(): void {
    this.loadGames();
  }

  games = signal<AdminGameEntry[]>([]);
  editingGame = signal<AdminGameEntry | null>(null);
  editName = signal<string | null>(null);
  editSteamAppId = signal<number | null>(null);
  editSteamName = signal<string | null>(null);
  editGogId = signal<number | null>(null);
  editGogName = signal<string | null>(null);
  editMetacriticScore = signal<number | null>(null);
  editMetacriticName = signal<string | null>(null);

  filterMissingAppId = signal(false);
  filterMissingStoreIds = signal(false);
  filterNameMismatch = signal(false);
  filterScrapeFailed = signal(false);
  searchName = signal('');

  sortField = signal<SortField>('name');
  sortDirection = signal<SortDirection>('asc');

  // Pagination
  pageSize = signal(50);
  currentPage = signal(0);

  // Rescrape modal state
  rescrapeModalOpen = signal(false);
  rescrapeGame = signal<AdminGameEntry | null>(null);
  rescrapeSearchQuery = signal('');
  rescrapeSearchResults = signal<ScrapedGameInfo[]>([]);
  rescrapeSearching = signal(false);
  rescrapeInProgress = signal(false);
  rescrapeMessage = signal<{ type: 'success' | 'error'; text: string } | null>(null);

  // Rescrape all state
  rescrapeAllModalOpen = signal(false);
  rescrapeAllInProgress = signal(false);
  rescrapeAllProgress = signal(0);
  rescrapeAllTotal = signal(0);
  rescrapeAllSuccessCount = signal(0);
  rescrapeAllFailCount = signal(0);
  rescrapeAllStartTime = signal<number | null>(null);
  rescrapeAllElapsedSeconds = signal(0);
  rescrapeAllCurrentGame = signal<string | null>(null);
  rescrapeAllLastResult = signal<{ name: string; success: boolean; text: string } | null>(null);
  private rescrapeAllTimerInterval: ReturnType<typeof setInterval> | null = null;

  filteredAndSortedGames = computed(() => {
    const allGames = this.games();
    const showMissingAppId = this.filterMissingAppId();
    const showMissingStoreIds = this.filterMissingStoreIds();
    const showNameMismatch = this.filterNameMismatch();
    const showScrapeFailed = this.filterScrapeFailed();
    const nameQuery = this.searchName().trim().toLowerCase();
    const field = this.sortField();
    const direction = this.sortDirection();

    let filtered: AdminGameEntry[];
    if (!showMissingAppId && !showMissingStoreIds && !showNameMismatch && !showScrapeFailed) {
      filtered = [...allGames];
    } else {
      filtered = allGames.filter(
        (game) =>
          (showMissingAppId && game.steamAppId === null) ||
          (showMissingStoreIds &&
            game.steamAppId === null &&
            game.gogId === null &&
            game.epicId === null) ||
          (showNameMismatch && game.steamName !== null && game.steamName !== game.name) ||
          (showScrapeFailed && game.lastScrapeFailed),
      );
    }

    if (nameQuery) {
      filtered = filtered.filter((game) =>
        [game.name, game.steamName, game.gogName, game.epicName, game.metacriticName].some(
          (n) => n !== null && n.toLowerCase().includes(nameQuery),
        ),
      );
    }

    filtered.sort((a, b) => {
      let comparison = 0;
      if (field === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (field === 'rating') {
        comparison = a.rating - b.rating;
      } else if (field === 'steamAppId') {
        const aVal = a.steamAppId ?? -1;
        const bVal = b.steamAppId ?? -1;
        comparison = aVal - bVal;
      } else if (field === 'completeness') {
        comparison = a.completenessPercent - b.completenessPercent;
      }
      return direction === 'asc' ? comparison : -comparison;
    });

    return filtered;
  });

  // Paginated view of filtered games
  paginatedGames = computed(() => {
    const allFiltered = this.filteredAndSortedGames();
    const page = this.currentPage();
    const size = this.pageSize();
    const start = page * size;
    return allFiltered.slice(start, start + size);
  });

  // Pagination metadata
  totalPages = computed(() => Math.ceil(this.filteredAndSortedGames().length / this.pageSize()));
  totalItems = computed(() => this.filteredAndSortedGames().length);
  startItem = computed(() => this.currentPage() * this.pageSize() + 1);
  endItem = computed(() => Math.min((this.currentPage() + 1) * this.pageSize(), this.totalItems()));

  // Time tracking for rescrape all
  formattedElapsedTime = computed(() => this.formatTime(this.rescrapeAllElapsedSeconds()));

  estimatedRemainingSeconds = computed(() => {
    const progress = this.rescrapeAllProgress();
    const total = this.rescrapeAllTotal();
    const elapsed = this.rescrapeAllElapsedSeconds();

    if (progress === 0 || elapsed === 0) return null;

    const avgTimePerGame = elapsed / progress;
    const remaining = total - progress;
    return Math.round(avgTimePerGame * remaining);
  });

  formattedRemainingTime = computed(() => {
    const remaining = this.estimatedRemainingSeconds();
    if (remaining === null) return null;
    return this.formatTime(remaining);
  });

  setSortField(field: SortField): void {
    if (this.sortField() === field) {
      this.sortDirection.update((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortField.set(field);
      this.sortDirection.set(field === 'rating' || field === 'completeness' ? 'desc' : 'asc');
    }
    this.currentPage.set(0); // Reset to first page when sorting changes
  }

  // Pagination methods
  goToPage(page: number): void {
    if (page >= 0 && page < this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  nextPage(): void {
    this.goToPage(this.currentPage() + 1);
  }

  prevPage(): void {
    this.goToPage(this.currentPage() - 1);
  }

  setPageSize(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(0); // Reset to first page when page size changes
  }

  startEdit(game: AdminGameEntry): void {
    this.editingGame.set(game);
    this.editName.set(game.name);
    this.editSteamAppId.set(game.steamAppId);
    this.editSteamName.set(game.steamName);
    this.editGogId.set(game.gogId);
    this.editGogName.set(game.gogName);
    this.editMetacriticScore.set(game.metacriticScore);
    this.editMetacriticName.set(game.metacriticName);
  }

  cancelEdit(): void {
    this.editingGame.set(null);
    this.editName.set(null);
    this.editSteamAppId.set(null);
    this.editSteamName.set(null);
    this.editGogId.set(null);
    this.editGogName.set(null);
    this.editMetacriticScore.set(null);
    this.editMetacriticName.set(null);
  }

  saveEdit(): void {
    const game = this.editingGame();
    if (!game) return;

    const updates = {
      name: this.editName() ?? game.name,
      steamAppId: this.editSteamAppId(),
      steamName: this.editSteamName(),
      gogId: this.editGogId(),
      gogName: this.editGogName(),
      metacriticScore: this.editMetacriticScore(),
      metacriticName: this.editMetacriticName(),
    };

    this.gamesService
      .updateCatalogValues(game.id, updates)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          // Update local data instead of full reload; manual edits reset the scrape-failed flag
          this.games.update((games) =>
            games.map((g) =>
              g.id === game.id ? { ...g, ...updates, lastScrapeFailed: false } : g,
            ),
          );
          this.cancelEdit();
        },
        error: (err) => console.error(err),
      });
  }

  onFlagChange(game: AdminGameEntry): void {
    this.gamesService
      .updateGameFlags(game.id, gameFlagsOf(game))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: (err) => console.error(err),
      });
  }

  private loadGames(): void {
    this.gamesService
      .getAdminGames()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (games) => this.games.set(games),
        error: (err) => console.error(err),
      });
  }

  // Rescrape modal methods
  openRescrapeModal(game: AdminGameEntry): void {
    this.rescrapeGame.set(game);
    this.rescrapeSearchQuery.set(game.name);
    this.rescrapeSearchResults.set([]);
    this.rescrapeMessage.set(null);
    this.rescrapeModalOpen.set(true);
    this.searchIgdb();
  }

  closeRescrapeModal(): void {
    this.rescrapeModalOpen.set(false);
    this.rescrapeGame.set(null);
    this.rescrapeSearchQuery.set('');
    this.rescrapeSearchResults.set([]);
    this.rescrapeMessage.set(null);
  }

  searchIgdb(): void {
    const query = this.rescrapeSearchQuery();
    if (!query.trim()) return;

    this.rescrapeSearching.set(true);
    this.rescrapeMessage.set(null);
    this.scraperService
      .searchGames(query, 10)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.rescrapeSearchResults.set(result.results);
          this.rescrapeSearching.set(false);
        },
        error: (err) => {
          console.error(err);
          this.rescrapeSearching.set(false);
          this.rescrapeMessage.set({ type: 'error', text: 'Search failed. Please try again.' });
        },
      });
  }

  rescrapeWithIgdbId(igdbId: number): void {
    const game = this.rescrapeGame();
    if (!game) return;

    this.rescrapeInProgress.set(true);
    this.rescrapeMessage.set(null);
    this.gamesService
      .rescrapeGame(game.id, { igdbId })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.rescrapeInProgress.set(false);
          if (result.success) {
            this.rescrapeMessage.set({
              type: 'success',
              text: result.message || 'Game data updated successfully!',
            });
          } else {
            this.rescrapeMessage.set({ type: 'error', text: result.message || 'Rescrape failed.' });
          }
          this.updateGameInList(game.id, result);
        },
        error: (err) => {
          console.error(err);
          this.rescrapeInProgress.set(false);
          this.rescrapeMessage.set({ type: 'error', text: 'Rescrape failed. Please try again.' });
        },
      });
  }

  rescrapeAutomatic(): void {
    const game = this.rescrapeGame();
    if (!game) return;

    this.rescrapeInProgress.set(true);
    this.rescrapeMessage.set(null);
    this.gamesService
      .rescrapeGame(game.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.rescrapeInProgress.set(false);
          if (result.success) {
            this.rescrapeMessage.set({
              type: 'success',
              text: result.message || 'Game data updated successfully!',
            });
          } else {
            this.rescrapeMessage.set({ type: 'error', text: result.message || 'Rescrape failed.' });
          }
          this.updateGameInList(game.id, result);
        },
        error: (err) => {
          console.error(err);
          this.rescrapeInProgress.set(false);
          this.rescrapeMessage.set({ type: 'error', text: 'Rescrape failed. Please try again.' });
        },
      });
  }

  private updateGameInList(gameId: string, result: RescrapeResult): void {
    this.games.update((games) =>
      games.map((g) => {
        if (g.id !== gameId) return g;
        const updatedFields = result.updatedFields;
        return {
          ...g,
          steamAppId: updatedFields?.steamAppId ?? g.steamAppId,
          gogLink: updatedFields?.gogLink ?? g.gogLink,
          lastScrapeFailed: !result.success,
          // Append timestamp to force thumbnail refresh
          thumbnailUrl: g.thumbnailUrl + '?t=' + Date.now(),
        };
      }),
    );
  }

  // Rescrape All functionality
  openRescrapeAllModal(): void {
    this.rescrapeAllModalOpen.set(true);
    this.rescrapeAllProgress.set(0);
    this.rescrapeAllTotal.set(this.filteredAndSortedGames().length);
    this.rescrapeAllSuccessCount.set(0);
    this.rescrapeAllFailCount.set(0);
    this.rescrapeAllCurrentGame.set(null);
    this.rescrapeAllLastResult.set(null);
  }

  closeRescrapeAllModal(): void {
    this.rescrapeAllModalOpen.set(false);
    this.rescrapeAllInProgress.set(false);
  }

  startRescrapeAll(): void {
    const gamesToRescrape = this.shuffle([...this.filteredAndSortedGames()]);
    if (gamesToRescrape.length === 0) return;

    this.rescrapeAllInProgress.set(true);
    this.rescrapeAllProgress.set(0);
    this.rescrapeAllTotal.set(gamesToRescrape.length);
    this.rescrapeAllSuccessCount.set(0);
    this.rescrapeAllFailCount.set(0);
    this.rescrapeAllCurrentGame.set(null);
    this.rescrapeAllLastResult.set(null);
    this.startRescrapeAllTimer();

    // Process games sequentially in shuffled order to avoid overwhelming the API
    this.processNextGame(gamesToRescrape, 0);
  }

  private shuffle(games: AdminGameEntry[]): AdminGameEntry[] {
    for (let i = games.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [games[i], games[j]] = [games[j], games[i]];
    }
    return games;
  }

  private processNextGame(games: AdminGameEntry[], index: number): void {
    if (index >= games.length || !this.rescrapeAllInProgress()) {
      this.rescrapeAllInProgress.set(false);
      this.rescrapeAllCurrentGame.set(null);
      this.stopRescrapeAllTimer();
      // Reload games to get updated data
      this.loadGames();
      return;
    }

    const game = games[index];
    this.rescrapeAllProgress.set(index + 1);
    this.rescrapeAllCurrentGame.set(game.name);

    this.gamesService
      .rescrapeGame(game.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (result.success) {
            this.rescrapeAllSuccessCount.update((c) => c + 1);
          } else {
            this.rescrapeAllFailCount.update((c) => c + 1);
          }
          this.rescrapeAllLastResult.set({
            name: result.gameName || game.name,
            success: result.success,
            text: result.success
              ? this.describeUpdatedFields(result)
              : result.message || 'Rescrape failed',
          });
          // Small delay to avoid rate limiting
          setTimeout(() => this.processNextGame(games, index + 1), 500);
        },
        error: () => {
          this.rescrapeAllFailCount.update((c) => c + 1);
          this.rescrapeAllLastResult.set({
            name: game.name,
            success: false,
            text: 'Request failed',
          });
          setTimeout(() => this.processNextGame(games, index + 1), 500);
        },
      });
  }

  private describeUpdatedFields(result: RescrapeResult): string {
    const fields = result.updatedFields;
    if (!fields) return 'updated';
    const changed: string[] = [];
    if (fields.thumbnailUrl) changed.push('thumbnail');
    if (fields.steamAppId != null) changed.push('Steam app ID');
    if (fields.steamLink) changed.push('Steam link');
    if (fields.gogLink) changed.push('GOG link');
    if (fields.epicLink) changed.push('Epic link');
    if (fields.rating != null) changed.push('rating');
    if (fields.genres && fields.genres.length > 0) changed.push('genres');
    return changed.length > 0 ? `updated ${changed.join(', ')}` : 'no new data found';
  }

  cancelRescrapeAll(): void {
    this.rescrapeAllInProgress.set(false);
    this.stopRescrapeAllTimer();
  }

  private startRescrapeAllTimer(): void {
    this.rescrapeAllStartTime.set(Date.now());
    this.rescrapeAllElapsedSeconds.set(0);
    this.rescrapeAllTimerInterval = setInterval(() => {
      const startTime = this.rescrapeAllStartTime();
      if (startTime) {
        this.rescrapeAllElapsedSeconds.set(Math.floor((Date.now() - startTime) / 1000));
      }
    }, 1000);
  }

  private stopRescrapeAllTimer(): void {
    if (this.rescrapeAllTimerInterval) {
      clearInterval(this.rescrapeAllTimerInterval);
      this.rescrapeAllTimerInterval = null;
    }
  }

  private formatTime(seconds: number): string {
    if (seconds < 60) {
      return `${seconds}s`;
    }
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    if (minutes < 60) {
      return `${minutes}m ${remainingSeconds}s`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  }
}
