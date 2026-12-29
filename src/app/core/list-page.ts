import { DestroyRef, Directive, Resource, Signal, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationStart, Router, Scroll } from '@angular/router';
import { ListMemory, ListState } from './list-memory';
import { Page } from './models';
import { MAX_PAGE_SIZE } from './pager';

const SIZE_KEY = 'elmistr.perPage';

function savedSize(): number {
  const size = Number(localStorage.getItem(SIZE_KEY));
  return Number.isInteger(size) && size >= 1 && size <= MAX_PAGE_SIZE ? size : 10;
}

/**
 * A searchable, sortable list. The filters live in the URL, so they survive a reload and can be linked to.
 * Going back to it also brings back the rows and the scroll position.
 */
@Directive()
export abstract class ListPage {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly memory = inject(ListMemory);
  private readonly returningTo = this.stateToRestore();
  private rows: Signal<unknown> = computed(() => undefined);
  private searchTimer?: ReturnType<typeof setTimeout>;

  readonly q = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();
  protected readonly pageNumber = computed(() => Math.max(0, Math.trunc(Number(this.page())) || 0));

  /** Rows on a page: one choice for all lists, remembered in this browser. */
  protected readonly size = signal(savedSize());

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.searchTimer));
    let restored = false;
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.memory.save({ url: this.router.url, rows: this.rows(), scrollY: window.scrollY });
      } else if (event instanceof Scroll && !restored) {
        restored = true;
        const top = this.returningTo?.scrollY;
        // In the next frame, because the router itself goes to the top at this moment.
        if (top) requestAnimationFrame(() => window.scrollTo({ top }));
      }
    });
  }

  /** Only for going back. A link in the menu opens a fresh list. */
  private stateToRestore(): ListState | undefined {
    const navigation = this.router.currentNavigation();
    if (!navigation || (navigation.trigger !== 'popstate' && !navigation.extras.state?.['back'])) return undefined;
    const url = this.router.serializeUrl(navigation.finalUrl ?? navigation.extractedUrl);
    const state = this.memory.get(url.split('?')[0]);
    return state?.url === url ? state : undefined;
  }

  /**
   * Keeps the current rows on screen while the next ones load, so the table does not flicker.
   * After going back it starts with the rows from before, and still loads them again.
   */
  protected keepRows<T>(resource: Resource<Page<T> | undefined>): Signal<Page<T> | undefined> {
    const rows = linkedSignal<Page<T> | undefined, Page<T> | undefined>({
      source: () => (resource.hasValue() ? resource.value() : undefined),
      computation: (loaded, previous) => loaded ?? (previous ? previous.value : (this.returningTo?.rows as Page<T> | undefined)),
    });
    this.rows = rows;
    // The last page can disappear, for example after its only row was deleted.
    effect(() => {
      const loaded = resource.hasValue() ? resource.value() : undefined;
      if (loaded && loaded.items.length === 0 && loaded.totalPages > 0) this.goTo(loaded.totalPages - 1);
    });
    return rows;
  }

  protected searchLater(event: Event): void {
    const q = (event.target as HTMLInputElement).value.trim() || null;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.filter({ q }), 300);
  }

  /** Changes some filters, keeps the others and goes back to the first page. */
  protected filter(changes: Record<string, string | null>): void {
    this.navigate({ ...changes, page: null }, true);
  }

  protected goTo(page: number): void {
    this.navigate({ page: page || null }, false);
  }

  protected resize(size: number): void {
    localStorage.setItem(SIZE_KEY, String(size));
    this.size.set(size);
    this.filter({}); // Back to the first page.
  }

  private navigate(queryParams: Record<string, string | number | null>, replaceUrl: boolean): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl });
  }
}
