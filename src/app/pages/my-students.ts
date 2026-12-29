import { Component, inject, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { OptionNamePipe } from '../core/option-name.pipe';
import { Pager } from '../core/pager';
import { SortHeader } from '../core/sort-header';
import { StudentDialog } from './student-dialog';

/** The students of the teacher or center that is signed in. Admins have the full lists instead. */
@Component({
  selector: 'app-my-students',
  imports: [LoadState, OptionNamePipe, Pager, RouterLink, SortHeader, StudentDialog],
  template: `
    <header class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
      <div>
        <h1 class="h3 mb-1">{{ i18n.t('myStudents') }}</h1>
        <p class="text-secondary mb-0">{{ i18n.t('myStudentsHint') }}</p>
      </div>
      @if (auth.can('MY_STUDENTS_UPDATE')) { <button class="btn btn-primary" (click)="dialog().open()"><i class="bi bi-person-plus me-2" aria-hidden="true"></i>{{ i18n.t('addStudent') }}</button> }
    </header>
    <div class="card">
      <div class="p-3 border-bottom">
        <div class="search">
          <i class="bi bi-search" aria-hidden="true"></i>
          <input type="search" class="form-control" [value]="q() ?? ''" (input)="searchLater($event)" [placeholder]="i18n.t('name')" [attr.aria-label]="i18n.t('name')" dir="auto" />
        </div>
      </div>
      @if (students.error()) {
        <app-load-state [error]="students.error()" (retry)="students.reload()" />
      } @else if (shown(); as result) {
        @if (result.totalItems === 0) {
          <div class="empty">
            <i class="bi bi-people" aria-hidden="true"></i>
            <h2 class="h5 mb-0">{{ i18n.t(q() ? 'noResults' : 'noStudents') }}</h2>
            @if (q()) { <button class="btn btn-outline-secondary" (click)="filter({ q: null })">{{ i18n.t('clearFilters') }}</button> }
          </div>
        } @else {
          <div class="table-responsive" [class.refreshing]="students.isLoading()" [attr.aria-busy]="students.isLoading()">
            <table class="table table-stack align-middle mb-0">
              <thead>
                <tr>
                  <th appSort="name" [current]="sort()" (sortChange)="filter({ sort: $event })">{{ i18n.t('name') }}</th>
                  <th scope="col">{{ i18n.t('type') }}</th>
                  <th appSort="grade" [current]="sort()" (sortChange)="filter({ sort: $event })">{{ i18n.t('grade') }}</th>
                  @if (auth.hasRole('CENTER')) { <th></th> }
                </tr>
              </thead>
              <tbody>
                @for (student of result.items; track student.kind + student.id) {
                  <tr>
                    <td>
                      @if (auth.hasRole('CENTER')) { <a class="row-link fw-medium" [routerLink]="['/my-students', student.kind, student.id]"><bdi>{{ student.fullName }}</bdi></a> }
                      @else { <bdi class="fw-medium">{{ student.fullName }}</bdi> }
                      @if (student.managedBy) { <div class="small text-secondary">{{ i18n.t('managedBy') }} <bdi>{{ student.managedBy }}</bdi></div> }
                    </td>
                    <td [attr.data-label]="i18n.t('type')"><span class="role-tag">{{ i18n.t(student.kind === 'CHILD' ? 'child' : 'role.USER') }}</span></td>
                    <td [attr.data-label]="i18n.t('grade')">@if (student.grade) { {{ student.grade | optionName: (grades.hasValue() ? grades.value() : undefined) }} } @else { – }</td>
                    @if (auth.hasRole('CENTER')) { <td class="text-end"><a class="btn btn-sm btn-outline-secondary" [routerLink]="['/my-students', student.kind, student.id]">{{ i18n.t('details') }}</a></td> }
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="pageNumber()" [totalPages]="result.totalPages" [total]="result.totalItems" [size]="result.size" (go)="goTo($event)" (sizeChange)="resize($event)" />
        }
      } @else { <app-load-state /> }
    </div>
    <app-student-dialog (saved)="students.reload()" />
  `,
})
export class MyStudentsPage extends ListPage {
  protected readonly i18n = inject(I18n);
  /** Only centers can open a student. */
  protected readonly auth = inject(Auth);
  protected readonly dialog = viewChild.required(StudentDialog);
  private readonly api = inject(Api);

  protected readonly students = rxResource({
    params: () => ({ search: this.q() ?? '', sort: this.sort() ?? '', page: this.pageNumber(), size: this.size() }),
    stream: ({ params }) => this.api.myStudents(params),
  });
  protected readonly shown = this.keepRows(this.students);
  protected readonly grades = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('grades') });
}
