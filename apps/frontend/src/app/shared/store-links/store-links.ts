import { Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { CollectionEntry } from '../../domain/entities/CollectionEntry';
import { formatPlaytimeHours } from '../formatters';
import { epicSearchUrl, gogSearchUrl, hltbSearchUrl, steamSearchUrl } from '../store-links';

@Component({
  selector: 'app-store-links',
  imports: [DecimalPipe, MatIconModule],
  templateUrl: './store-links.html',
  styleUrl: './store-links.scss',
})
export class StoreLinks {
  readonly game = input.required<CollectionEntry>();

  protected readonly getSteamSearchUrl = steamSearchUrl;
  protected readonly getGogSearchUrl = gogSearchUrl;
  protected readonly getEpicSearchUrl = epicSearchUrl;
  protected readonly getHltbSearchUrl = hltbSearchUrl;
  protected readonly formatPlaytime = formatPlaytimeHours;
}
