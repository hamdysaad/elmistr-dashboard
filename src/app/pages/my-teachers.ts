import { Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Avatar } from '../core/avatar';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { OptionNamePipe } from '../core/option-name.pipe';
import { Pager } from '../core/pager';
import { SortHeader } from '../core/sort-header';

/** The teachers of the center that is signed in. Only admins add and remove them. */
@Component({
  selector: 'app-my-teachers',
  imports: [Avatar, LoadState, OptionNamePipe, Pager, RouterLink, SortHeader],
  template: `
    <h1 class="h3 mb-1">{{ i18n.t('myTeachers') }}</h1>
    <p class="text-secondary mb-4">{{ i18n.t('myTeachersHint') }}</p>
    <div class="card">
      <div class="p-3 border-bottom">
        <div class="search">
          <i class="bi bi-search" aria-hidden="true"></i>
          <input type="search" class="form-control" [value]="q() ?? ''" (input)="searchLater($event)" [placeholder]="i18n.t('name')" [attr.aria-label]="i18n.t('name')" dir="auto" />
        </div>
      </div>
      @if (teachers.error()) {
        <app-load-state [error]="teachers.error()" (retry)="teachers.reload()" />
      } @else if (shown(); as result) {
        @if (result.totalItems === 0) {
          <div class="empty">
            <i class="bi bi-person-video3" aria-hidden="true"></i>
            <h2 class="h5 mb-0">{{ i18n.t(q() ? 'noResults' : 'noTeachers') }}</h2>
            @if (q()) { <button class="btn btn-outline-secondary" (click)="filter({ q: null })">{{ i18n.t('clearFilters') }}</button> }
          </div>
        } @else {
          <div class="table-responsive" [class.refreshing]="teachers.isLoading()" [attr.aria-busy]="teachers.isLoading()">
            <table class="table table-stack align-middle mb-0">
              <thead>
                <tr>
                  <th appSort="name" [current]="sort()" (sortChange)="filter({ sort: $event })">{{ i18n.t('name') }}</th>
                  <th scope="col">{{ i18n.t('subjects') }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (teacher of result.items; track teacher.id) {
                  <tr>
                    <td><div class="d-flex align-items-center gap-3"><app-avatar [name]="teacher.fullName" /><a class="row-link fw-medium" [routerLink]="['/my-teachers', teacher.id]"><bdi>{{ teacher.fullName }}</bdi></a></div></td>
                    <td [attr.data-label]="i18n.t('subjects')"><div class="d-flex flex-wrap gap-1">@for (code of teacher.subjects; track code) { <span class="role-tag">{{ code | optionName: (subjects.hasValue() ? subjects.value() : undefined) }}</span> }</div></td>
                    <td class="text-end"><a class="btn btn-sm btn-outline-secondary" [routerLink]="['/my-teachers', teacher.id]">{{ i18n.t('details') }}</a></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="pageNumber()" [totalPages]="result.totalPages" [total]="result.totalItems" [size]="result.size" (go)="goTo($event)" (sizeChange)="resize($event)" />
        }
      } @else { <app-load-state /> }
    </div>
  `,
})
export class MyTeachersPage extends ListPage {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);

  protected readonly teachers = rxResource({
    params: () => ({ search: this.q() ?? '', sort: this.sort() ?? '', page: this.pageNumber(), size: this.size() }),
    stream: ({ params }) => this.api.myCenterTeachers(params),
  });
  protected readonly shown = this.keepRows(this.teachers);
  protected readonly subjects = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('subjects') });
}
