import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, beforeEach, it, vi, MockedObject, expect } from 'vitest';
import { ActivatedRoute } from '@angular/router';

import { Bookshelf } from './bookshelf';
import { GamesService } from '../../services/games.service';
import { CollectionEntry } from '../../domain/entities/CollectionEntry';

describe('Bookshelf', () => {
  let component: Bookshelf;
  let fixture: ComponentFixture<Bookshelf>;
  let gamesServiceSpy: MockedObject<GamesService>;

  const createMockGame = (overrides: Partial<CollectionEntry> = {}): CollectionEntry => ({
    id: 'test-id-1',
    name: 'Test Game',
    thumbnailUrl: 'https://example.com/thumb.jpg',
    rating: 85,
    markedAsPlayed: true,
    markedAsHidden: false,
    markedForLater: false,
    storeLinks: {
      steamLink: null,
      steamRating: null,
      gogLink: null,
      epicLink: null,
      metacriticLink: null,
      metacriticScore: null,
      hltbLink: null,
      hltbMainHours: null,
    },
    genres: [],
    ...overrides,
  });

  const setup = async (variantParam: string | null = null) => {
    const spy = {
      getAllGames: vi.fn().mockReturnValue(of([])),
      updateGameFlags: vi.fn().mockReturnValue(of(createMockGame())),
    };

    await TestBed.configureTestingModule({
      imports: [Bookshelf],
      providers: [
        { provide: GamesService, useValue: spy },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => variantParam } } },
        },
      ],
    }).compileComponents();

    gamesServiceSpy = TestBed.inject(GamesService) as MockedObject<GamesService>;
    fixture = TestBed.createComponent(Bookshelf);
    component = fixture.componentInstance;
  };

  describe('initialization', () => {
    beforeEach(() => setup());

    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should call getAllGames on init', () => {
      fixture.detectChanges();
      expect(gamesServiceSpy.getAllGames).toHaveBeenCalledTimes(1);
    });

    it('should default to the spines variant', () => {
      expect(component.variant()).toBe('spines');
    });
  });

  describe('variant param', () => {
    it('should use a valid variant from the route', async () => {
      await setup('covers');
      fixture.detectChanges();
      expect(component.variant()).toBe('covers');
    });

    it('should fall back to spines for an unknown variant', async () => {
      await setup('nonsense');
      fixture.detectChanges();
      expect(component.variant()).toBe('spines');
    });
  });

  describe('played games filtering', () => {
    beforeEach(() => setup());

    it('should keep only played, non-hidden games sorted by rating desc', async () => {
      const games = [
        createMockGame({ id: '1', name: 'Unplayed', markedAsPlayed: false }),
        createMockGame({ id: '2', name: 'Hidden', markedAsHidden: true }),
        createMockGame({ id: '3', name: 'Low', rating: 50 }),
        createMockGame({ id: '4', name: 'High', rating: 95 }),
      ];
      gamesServiceSpy.getAllGames.mockReturnValue(of(games));

      fixture.detectChanges();
      await fixture.whenStable();

      expect(component.games().map((g) => g.name)).toEqual(['High', 'Low']);
    });
  });

  describe('shelves', () => {
    beforeEach(() => setup());

    it('should group games into rating bands and drop empty bands', async () => {
      const games = [
        createMockGame({ id: '1', rating: 95 }),
        createMockGame({ id: '2', rating: 80 }),
        createMockGame({ id: '3', rating: 40 }),
      ];
      gamesServiceSpy.getAllGames.mockReturnValue(of(games));

      fixture.detectChanges();
      await fixture.whenStable();

      const shelves = component.shelves();
      expect(shelves.map((s) => s.label)).toEqual([
        'Masterpieces (90+)',
        'Great (75-89)',
        'Mixed (<60)',
      ]);
      expect(shelves[0].games.map((g) => g.id)).toEqual(['1']);
    });
  });

  describe('selection', () => {
    beforeEach(() => setup());

    it('should toggle selection', () => {
      const game = createMockGame({ id: '1' });

      component.select(game);
      expect(component.selected()?.id).toBe('1');

      component.select(game);
      expect(component.selected()).toBeNull();
    });

    it('should close the detail view', () => {
      component.select(createMockGame({ id: '1' }));
      component.closeDetail();
      expect(component.selected()).toBeNull();
    });
  });

  describe('flag changes', () => {
    beforeEach(() => setup());

    it('should call updateGameFlags and reload when game is unmarked as played', async () => {
      const game = createMockGame({ id: 'game-1', markedAsPlayed: false });
      gamesServiceSpy.updateGameFlags.mockReturnValue(of(game));

      fixture.detectChanges();
      component.onFlagChange(game);
      await fixture.whenStable();

      expect(gamesServiceSpy.updateGameFlags).toHaveBeenCalledWith('game-1', {
        markedAsPlayed: false,
        markedAsHidden: false,
        markedForLater: false,
      });
      expect(gamesServiceSpy.getAllGames).toHaveBeenCalledTimes(2);
    });

    it('should update the local signal when game stays played', async () => {
      const game = createMockGame({ id: 'game-1', markedAsPlayed: true });
      gamesServiceSpy.getAllGames.mockReturnValue(of([game]));
      gamesServiceSpy.updateGameFlags.mockReturnValue(of({ ...game, markedForLater: true }));

      fixture.detectChanges();
      await fixture.whenStable();
      const callCount = gamesServiceSpy.getAllGames.mock.calls.length;

      component.onFlagChange({ ...game, markedForLater: true });
      await fixture.whenStable();

      expect(gamesServiceSpy.getAllGames).toHaveBeenCalledTimes(callCount);
      expect(component.games()[0].markedForLater).toBe(true);
    });

    it('should log errors from updateGameFlags', async () => {
      const consoleSpy = vi.spyOn(console, 'error');
      gamesServiceSpy.updateGameFlags.mockReturnValue(throwError(() => new Error('fail')));

      component.onFlagChange(createMockGame());
      await fixture.whenStable();

      expect(consoleSpy).toHaveBeenCalled();
    });
  });
});
