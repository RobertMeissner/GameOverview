import { Routes } from '@angular/router';
import { MainLayout } from './layout/main-layout/main-layout';

// Feature pages are lazy-loaded so the initial bundle only contains the layout.
export const routes: Routes = [
  {
    path: '',
    component: MainLayout,
    children: [
      { path: '', redirectTo: 'catalog', pathMatch: 'full' },
      {
        path: 'catalog',
        loadComponent: () =>
          import('./features/catalog-component/catalog-component').then((m) => m.CatalogComponent),
      },
      {
        path: 'top-games',
        loadComponent: () => import('./features/top-games/top-games').then((m) => m.TopGames),
      },
      {
        path: 'short-games',
        loadComponent: () => import('./features/short-games/short-games').then((m) => m.ShortGames),
      },
      {
        path: 'backlog',
        loadComponent: () => import('./features/backlog/backlog').then((m) => m.Backlog),
      },
      { path: 'shelf', redirectTo: 'shelf/spines', pathMatch: 'full' },
      {
        path: 'shelf/:variant',
        loadComponent: () => import('./features/bookshelf/bookshelf').then((m) => m.Bookshelf),
      },
      {
        path: 'stores',
        loadComponent: () =>
          import('./features/store-dashboard/store-dashboard').then((m) => m.StoreDashboard),
      },
      {
        path: 'admin',
        loadComponent: () => import('./features/admin-panel/admin-panel').then((m) => m.AdminPanel),
      },
      {
        path: 'deduplication',
        loadComponent: () =>
          import('./features/game-deduplication/game-deduplication').then(
            (m) => m.GameDeduplication,
          ),
      },
      {
        path: 'scraper',
        loadComponent: () =>
          import('./features/game-scraper/game-scraper').then((m) => m.GameScraper),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
