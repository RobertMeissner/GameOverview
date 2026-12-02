import { Component, signal, output, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, MatListModule, MatIconModule, MatButtonModule],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  protected themeService = inject(ThemeService);

  protected libraryItems = signal<NavItem[]>([
    { path: '/catalog', label: 'Catalog', icon: 'apps' },
    { path: '/top-games', label: 'Top Games', icon: 'trophy' },
    { path: '/short-games', label: 'Short & Good', icon: 'hourglass_top' },
    { path: '/backlog', label: 'Backlog', icon: 'history' },
    { path: '/shelf', label: 'Bookshelf', icon: 'menu_book' },
  ]);

  protected manageItems = signal<NavItem[]>([
    { path: '/stores', label: 'Stores', icon: 'storefront' },
    { path: '/scraper', label: 'Game Scraper', icon: 'travel_explore' },
    { path: '/deduplication', label: 'Deduplication', icon: 'merge' },
    { path: '/admin', label: 'Admin', icon: 'admin_panel_settings' },
  ]);

  protected isCollapsed = signal(false);
  collapsedChange = output<boolean>();

  protected toggleCollapse() {
    this.isCollapsed.update((v) => !v);
    this.collapsedChange.emit(this.isCollapsed());
  }

  protected toggleTheme() {
    this.themeService.toggleTheme();
  }
}

interface NavItem {
  path: string;
  label: string;
  icon: string;
}
