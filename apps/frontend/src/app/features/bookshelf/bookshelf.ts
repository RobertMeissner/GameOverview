import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { GamesService } from '../../services/games.service';
import { CollectionEntry } from '../../domain/entities/CollectionEntry';
import { GameCard } from '../../shared/game-card/game-card';
import { gameFlagsOf } from '../../domain/entities/GameFlags';

export type ShelfVariant = 'spines' | 'covers' | 'rails';

export interface BookshelfShelf {
  label: string;
  games: CollectionEntry[];
}

const VARIANTS: ShelfVariant[] = ['spines', 'covers', 'rails'];

const RATING_BANDS: { label: string; min: number; max: number }[] = [
  { label: 'Masterpieces (90+)', min: 90, max: 101 },
  { label: 'Great (75-89)', min: 75, max: 90 },
  { label: 'Good (60-74)', min: 60, max: 75 },
  { label: 'Mixed (<60)', min: -1, max: 60 },
];

@Component({
  selector: 'app-bookshelf',
  imports: [CommonModule, RouterLink, MatIconModule, GameCard],
  templateUrl: './bookshelf.html',
  styleUrl: './bookshelf.scss',
})
export class Bookshelf implements OnInit {
  private gamesService = inject(GamesService);
  private route = inject(ActivatedRoute);

  protected readonly variants = VARIANTS;

  games = signal<CollectionEntry[]>([]);
  selected = signal<CollectionEntry | null>(null);

  variant = signal<ShelfVariant>('spines');

  shelves = computed<BookshelfShelf[]>(() => {
    const games = this.games();
    return RATING_BANDS.map((band) => ({
      label: band.label,
      games: games.filter((g) => g.rating >= band.min && g.rating < band.max),
    })).filter((shelf) => shelf.games.length > 0);
  });

  ngOnInit(): void {
    const param = this.route.snapshot.paramMap.get('variant');
    if (param && (VARIANTS as string[]).includes(param)) {
      this.variant.set(param as ShelfVariant);
    }
    this.loadGames();
  }

  select(game: CollectionEntry): void {
    this.selected.set(this.selected()?.id === game.id ? null : game);
  }

  closeDetail(): void {
    this.selected.set(null);
  }

  spineHue(id: string): number {
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
      hash = (hash * 31 + id.charCodeAt(i)) & 0xffffffff;
    }
    return Math.abs(hash) % 360;
  }

  spineHeight(rating: number): number {
    return 72 + Math.round((rating / 100) * 28);
  }

  onFlagChange(game: CollectionEntry): void {
    const updates = gameFlagsOf(game);
    this.gamesService.updateGameFlags(game.id, updates).subscribe({
      next: () => {
        if (!game.markedAsPlayed) {
          this.loadGames();
        } else {
          this.games.update((games) =>
            games.map((g) => (g.id === game.id ? { ...g, ...updates } : g)),
          );
        }
      },
      error: (err) => console.error(err),
    });
  }

  private loadGames(): void {
    this.gamesService.getAllGames().subscribe({
      next: (games) => {
        this.games.set(
          games
            .filter((g) => g.markedAsPlayed && !g.markedAsHidden)
            .sort((a, b) => b.rating - a.rating),
        );
      },
      error: (err) => console.error(err),
    });
  }
}
