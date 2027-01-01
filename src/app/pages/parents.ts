import { Component, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { Pager } from '../core/pager';
import { ParentsTable } from './parents-table';

/** All users who have children. With `own` in the route, the parents of the students of the teacher or center that is signed in. */
@Component({
  selector: 'app-parents',
  imports: [LoadState, Pager, ParentsTable],
  template: `
    <header class="mb-4">
      <h1 class="h3 mb-1">{{ i18n.t('parents') }}</h1>
      <p class="text-secondary mb-0">{{ i18n.t(own() ? 'myParentsHint' : 'parentsHint') }}</p>
    </header>
    <div class="card">
      <div class="p-3 border-bottom">
        <div class="search">
          <i class="bi bi-search" aria-hidden="true"></i>
          @let hint = i18n.t(!own() ? 'searchParents' : auth.hasRole('TEACHER') ? 'searchMyParents' : 'searchParentNames');
          <input type="search" class="form-control" [value]="q() ?? ''" (input)="searchLater($event)" [placeholder]="hint" [attr.aria-label]="hint" dir="auto" />
        </div>
      </div>
      @if (parents.error()) {
        <app-load-state [error]="parents.error()" (retry)="parents.reload()" />
      } @else if (shown(); as result) {
        @if (result.totalItems === 0) {
          <div class="empty">
            <i class="bi bi-people" aria-hidden="true"></i>
            <h2 class="h5 mb-0">{{ i18n.t(q() ? 'noResults' : 'noParents') }}</h2>
            @if (q()) { <button class="btn btn-outline-secondary" (click)="filter({ q: null })">{{ i18n.t('clearFilters') }}</button> }
          </div>
        } @else {
          <div class="table-responsive" [class.refreshing]="parents.isLoading()" [attr.aria-busy]="parents.isLoading()">
            <app-parents-table [parents]="result.items" [grades]="grades.hasValue() ? grades.value() : undefined" [own]="own()" />
          </div>
          <app-pager [page]="pageNumber()" [totalPages]="result.totalPages" [total]="result.totalItems" [size]="result.size" (go)="goTo($event)" (sizeChange)="resize($event)" />
        }
      } @else { <app-load-state /> }
    </div>
  `,
})
export class ParentsPage extends ListPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  readonly own = input(false);

  protected readonly parents = rxResource({
    params: () => ({ own: this.own(), filter: { search: this.q() ?? '', sort: '', page: this.pageNumber(), size: this.size() } }),
    stream: ({ params }) => this.api.parents(params.own, params.filter),
  });
  protected readonly shown = this.keepRows(this.parents);
  protected readonly grades = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('grades') });
}
