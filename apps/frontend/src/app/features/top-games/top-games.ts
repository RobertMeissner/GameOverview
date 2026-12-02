import { Component, inject, OnInit, signal } from '@angular/core';
import { CollectionEntry } from '../../domain/entities/CollectionEntry';
import { GamesService } from '../../services/games.service';
import { gameFlagsOf } from '../../domain/entities/GameFlags';
import { GameCard } from '../../shared/game-card/game-card';

@Component({
  selector: 'app-top-games',
  imports: [GameCard],
  templateUrl: './top-games.html',
  styleUrl: './top-games.scss',
})
export class TopGames implements OnInit {
  ngOnInit(): void {
    this.topGames();
  }

  private gamesService = inject(GamesService);

  games = signal<CollectionEntry[]>([]);

  protected topGames(): void {
    this.gamesService.getTopGames().subscribe({
      next: (games) => {
        this.games.set(games);
      },
      error: (err) => {
        console.log(err);
      },
    });
  }

  onFlagChange(game: CollectionEntry): void {
    const updates = gameFlagsOf(game);
    this.gamesService.updateGameFlags(game.id, updates).subscribe({
      next: () => {
        // Refresh the top games list since flagged games may no longer qualify
        this.topGames();
      },
      error: (err) => {
        console.error(err);
      },
    });
  }
}
