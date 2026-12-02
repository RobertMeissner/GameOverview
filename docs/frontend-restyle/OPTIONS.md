# Frontend Restyle Options

Context: the Angular frontend (`apps/frontend`) currently uses Bootstrap 5 + bootstrap-icons
with hand-written CSS variables in `src/styles.scss`. The sidebar collapse toggle is a plain
text chevron (`>` / `<`) in `src/app/layout/sidebar/sidebar.html:9`, and the nine nav items
are a flat, ungrouped list (including dead entries like `/settings` and `/about` that have no
routes).

Three restyle directions were prototyped as static mockups (same shell + catalog view):

| Option | Mockup | Light | Dark |
|--------|--------|-------|------|
| A — Angular Material (M3) | [option-a-material.html](option-a-material.html) | ![A light](screenshots/option-a-light.png) | ![A dark](screenshots/option-a-dark.png) |
| B — Custom M3-inspired (no new deps) | [option-b-custom-m3.html](option-b-custom-m3.html) | ![B light](screenshots/option-b-light.png) | ![B dark](screenshots/option-b-dark.png) |
| C — Bootstrap polish (minimal change) | [option-c-bootstrap-polish.html](option-c-bootstrap-polish.html) | ![C light](screenshots/option-c-light.png) | ![C dark](screenshots/option-c-dark.png) |

## Option A — Angular Material (Material 3)

Add `@angular/material` (+ `@angular/cdk`), theme it with the M3 Sass API keeping the violet
brand hue as the seed color.

- **Shell**: `mat-sidenav` (mode `side`, collapsible to a rail) replaces the hand-rolled
  sidebar; toggle becomes a real `mat-icon-button` with `chevron_left`/`chevron_right`.
  Nav uses `mat-nav-list` with the active item in a tonal "secondary container" pill.
- **Pages**: `mat-toolbar`/`mat-top-app-bar` per view, `mat-form-field` search (outlined,
  rounded-full), `mat-chip-set` for filters/genres, `mat-button-toggle-group` for sorting,
  `mat-card` game tiles, `mat-list` for dense views.
- **Theming**: dark mode via M3 `dark` color scheme, driven by the existing `ThemeService`.
- Pros: exactly the "material" look requested; accessible, keyboard-navigable components;
  maintained; consistent behavior across all 9 feature views.
- Cons: new dependency (~heavier bundle); every feature template must be migrated from
  Bootstrap classes to Material components; some admin/scraper forms will need the most work.

## Option B — Custom Material-3-inspired restyle (keep current stack)

Keep plain SCSS + CSS variables, but adopt M3 design tokens and patterns by hand.

- **Shell**: sidebar with grouped nav ("Library" / "Manage"), circular icon-button toggle
  (`chevron_left`/`chevron_right` instead of text `>`), active item as tonal pill.
- **Pages**: top app bar with search field, toolbar card with pill chips, segmented sort
  control, game cards with 20px radius and soft shadows; dark mode stays on the existing
  `[data-theme="dark"]` variables, just re-tuned to M3 surface levels.
- Pros: zero new dependencies, full control, smallest bundle, theming stays in one file;
  can ship incrementally view by view.
- Cons: we maintain our own component styles; less "free" accessibility than Material;
  more bespoke CSS to write per component.

## Option C — Bootstrap polish (smallest change)

Stay on Bootstrap 5 + bootstrap-icons; only fix the shell.

- Replace the text chevron with a `bi-chevron-left/right` icon button, group nav items,
  switch the game list to a card grid, use pill chips and a segmented sort control.
- Pros: lowest effort, no migration of feature templates, no new deps.
- Cons: still looks like Bootstrap, not Material; doesn't address the "hard to understand"
  structure beyond nav grouping.

## Structural refactor (applies to all options)

Independent of the visual library:

1. **Group the nav** and drop dead entries (`/settings`, `/about` have no routes in
   `app.routes.ts`) → "Library" (Catalog, Top Games, Short & Good, Backlog) and
   "Manage" (Stores, Scraper, Deduplication, Admin).
2. **Replace the text chevron** with an icon button; persist collapsed state (localStorage).
3. **Extract shared UI** into `src/app/shared/` components: `page-header` (title + search),
   `filter-toolbar` (chips + sort + export), `game-card`. All nine feature views currently
   duplicate filter/sort markup.
4. **Move theme tokens** to a single source (M3 tokens for A/B) so light/dark stay in sync.

## Recommendation

**Option A (Angular Material with an M3 theme seeded on the brand violet)** if the goal is a
maintained, accessible component library; **Option B** if bundle size / zero-dependency is
preferred. Both fix the chevron toggle and nav grouping; C is only worth it if no restyle
beyond the shell is wanted.

## Status: Option A implemented

The migration to Angular Material (M3) is done:

- `@angular/material` + `@angular/cdk` 22.x, Bootstrap removed; Roboto + Material Symbols via
  `src/index.html`
- Vibrant M3 theme in `src/styles.scss`: custom electric-violet/fuchsia primary palette with
  magenta tertiary (light) / rose tertiary (dark), driven by the existing `ThemeService`
  (`data-theme` attribute), with legacy CSS vars bridged to `--mat-sys-*` tokens
- Shell: `mat-sidenav` with grouped nav (Library / Manage), `mat-icon-button`
  `chevron_left`/`chevron_right` toggle (collapses to an icon rail), dead `/settings` and
  `/about` entries removed
- Shared components: `shared/game-card`, `shared/store-links`, `shared/game-flags`
  (`mat-card`, `mat-checkbox`), reused by Catalog / Top Games / Short & Good / Backlog
- All other views migrated to Material controls: `mat-raised-button`/`mat-stroked-button`,
  `mat-form-field` + `matInput`/`mat-select`, `mat-slider`, `mat-radio-button`,
  `mat-progress-bar`, `mat-spinner`, `mat-button-toggle-group`, `mat-chip-option`

Screenshots of the migrated app (mocked API): ![light](screenshots/migrated-catalog-light.png)
![dark](screenshots/migrated-catalog-dark.png)
![collapsed rail](screenshots/migrated-catalog-collapsed.png)
