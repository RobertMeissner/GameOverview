import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatSliderModule } from '@angular/material/slider';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatIconModule } from '@angular/material/icon';
import { CollectionEntry } from '../../domain/entities/CollectionEntry';
import { GamesService } from '../../services/games.service';
import { gameFlagsOf } from '../../domain/entities/GameFlags';
import { GameCard } from '../../shared/game-card/game-card';

@Component({
  selector: 'app-short-games',
  imports: [
    FormsModule,
    GameCard,
    MatCardModule,
    MatSliderModule,
    MatCheckboxModule,
    MatButtonToggleModule,
    MatProgressSpinnerModule,
    MatIconModule,
  ],
  templateUrl: './short-games.html',
  styleUrl: './short-games.scss',
})
export class ShortGames implements OnInit {
  private gamesService = inject(GamesService);

  games = signal<CollectionEntry[]>([]);
  loading = signal(false);

  // Filter settings with defaults
  maxHours = signal(5);
  noTimeLimit = signal(false);
  minRating = signal(80);
  sortBy = signal<'rating' | 'playtime'>('rating');

  ngOnInit(): void {
    this.loadGames();
  }

  loadGames(): void {
    this.loading.set(true);
    const maxHours = this.noTimeLimit() ? Infinity : this.maxHours();
    this.gamesService.getShortGoodGames(maxHours, this.minRating()).subscribe({
      next: (games) => {
        this.games.set(this.sortGames(games));
        this.loading.set(false);
      },
      error: (err) => {
        console.error(err);
        this.loading.set(false);
      },
    });
  }

  onFilterChange(): void {
    this.loadGames();
  }

  onSortChange(): void {
    this.games.update((games) => this.sortGames([...games]));
  }

  private sortGames(games: CollectionEntry[]): CollectionEntry[] {
    if (this.sortBy() === 'playtime') {
      return games.sort((a, b) => {
        const aHours = a.storeLinks?.hltbMainHours ?? Infinity;
        const bHours = b.storeLinks?.hltbMainHours ?? Infinity;
        return aHours - bHours; // Shortest first
      });
    } else {
      return games.sort((a, b) => b.rating - a.rating); // Highest rating first
    }
  }

  onFlagChange(game: CollectionEntry): void {
    const updates = gameFlagsOf(game);
    this.gamesService.updateGameFlags(game.id, updates).subscribe({
      next: () => {
        // Update local signal to trigger reactive updates
        this.games.update((games) =>
          games.map((g) => (g.id === game.id ? { ...g, ...updates } : g)),
        );
      },
      error: (err) => {
        console.error(err);
      },
    });
  }
}
