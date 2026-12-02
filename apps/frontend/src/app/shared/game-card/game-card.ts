import { Component, input, output } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { CollectionEntry } from '../../domain/entities/CollectionEntry';
import { formatPlaytimeHours } from '../formatters';
import { StoreLinks } from '../store-links/store-links';
import { GameFlags } from '../game-flags/game-flags';

@Component({
  selector: 'app-game-card',
  imports: [MatCardModule, MatIconModule, StoreLinks, GameFlags],
  templateUrl: './game-card.html',
  styleUrl: './game-card.scss',
})
export class GameCard {
  readonly game = input.required<CollectionEntry>();
  readonly rank = input<number | null>(null);
  readonly showPlaytimeBadge = input(false);
  readonly genresClickable = input(false);
  readonly activeGenres = input<string[]>([]);
  readonly idPrefix = input('game');

  readonly flagsChanged = output<CollectionEntry>();
  readonly genreToggled = output<string>();

  protected readonly formatPlaytime = formatPlaytimeHours;

  protected onGenreClick(genre: string): void {
    if (this.genresClickable()) {
      this.genreToggled.emit(genre);
    }
  }
}
