import { Component, DestroyRef, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { CatalogOption, Page, Parent } from '../core/models';
import { Pager } from '../core/pager';
import { ParentsTable } from './parents-table';

/** The parents of the children who learn with a teacher. */
@Component({
  selector: 'app-parents-card',
  imports: [LoadState, Pager, ParentsTable],
  template: `
    <section class="card">
      <h2 class="h5 p-4 pb-3 mb-0">{{ i18n.t('parentsOfStudents') }}@if (shown(); as result) {&ngsp;<span class="fw-normal text-secondary">· {{ result.totalItems }}</span>}</h2>
      @if (filter().search || parents.isLoading() || shown()?.totalItems) {
        <div class="px-4 pb-3">
          <div class="search">
            <i class="bi bi-search" aria-hidden="true"></i>
            <input type="search" class="form-control" [value]="filter().search" (input)="searchLater($event)" [placeholder]="i18n.t('searchParents')" [attr.aria-label]="i18n.t('searchParents')" dir="auto" />
          </div>
        </div>
      }
      @if (parents.error()) { <app-load-state [error]="parents.error()" (retry)="parents.reload()" /> }
      @else if (shown(); as result) {
        @if (result.items.length === 0) { <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t(filter().search ? 'noResults' : 'noParents') }}</p> }
        @else {
          <div class="table-responsive border-top" [class.refreshing]="parents.isLoading()" [attr.aria-busy]="parents.isLoading()">
            <app-parents-table [parents]="result.items" [grades]="grades()" />
          </div>
          <app-pager [page]="filter().page" [totalPages]="result.totalPages" (go)="goTo($event)" />
        }
      } @else { <app-load-state /> }
    </section>
  `,
})
export class ParentsCard {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private timer?: ReturnType<typeof setTimeout>;
  readonly teacherId = input.required<string>();
  readonly grades = input<CatalogOption[]>();

  /** Starts over for another teacher. */
  protected readonly filter = linkedSignal({ source: this.teacherId, computation: () => ({ search: '', page: 0 }) });
  protected readonly parents = rxResource({
    params: () => ({ id: this.teacherId(), ...this.filter() }),
    stream: ({ params }) => this.api.parentsOfTeacher(params.id, params.page, params.search),
  });
  /** The rows stay while the next ones load, so the card does not jump. */
  protected readonly shown = linkedSignal<{ id: string; loaded?: Page<Parent> }, Page<Parent> | undefined>({
    source: () => ({ id: this.teacherId(), loaded: this.parents.hasValue() ? this.parents.value() : undefined }),
    computation: ({ id, loaded }, previous) => loaded ?? (previous?.source.id === id ? previous.value : undefined),
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected goTo(page: number): void {
    clearTimeout(this.timer);
    this.filter.update((now) => ({ ...now, page }));
  }

  protected searchLater(event: Event): void {
    const search = (event.target as HTMLInputElement).value.trim();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.filter.set({ search, page: 0 }), 300);
  }
}
