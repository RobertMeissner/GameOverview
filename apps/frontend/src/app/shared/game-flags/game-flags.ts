import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { CollectionEntry } from '../../domain/entities/CollectionEntry';

@Component({
  selector: 'app-game-flags',
  imports: [FormsModule, MatCheckboxModule],
  templateUrl: './game-flags.html',
  styleUrl: './game-flags.scss',
})
export class GameFlags {
  readonly game = input.required<CollectionEntry>();
  readonly idPrefix = input.required<string>();
  readonly flagsChanged = output<CollectionEntry>();

  protected onChange(game: CollectionEntry): void {
    this.flagsChanged.emit(game);
  }
}
