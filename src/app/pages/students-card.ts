import { Component, DestroyRef, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { Page, Student } from '../core/models';
import { OptionNamePipe } from '../core/option-name.pipe';
import { Pager } from '../core/pager';

/** The users and children who learn with a teacher or at a center. */
@Component({
  selector: 'app-students-card',
  imports: [LoadState, OptionNamePipe, Pager, RouterLink],
  template: `
    <section class="card">
      <h2 class="h5 p-4 pb-3 mb-0">{{ i18n.t('students') }}@if (shown(); as result) {&ngsp;<span class="fw-normal text-secondary">· {{ result.totalItems }}</span>}</h2>
      @if (narrowed() || shown()?.totalItems) {
        <div class="d-flex flex-wrap gap-3 px-4 pb-3">
          <select class="form-select role-filter" [attr.aria-label]="i18n.t('grade')" (change)="show({ grade: valueOf($event) })">
            <option value="" [selected]="!filter().grade">{{ i18n.t('allGrades') }}</option>
            @for (option of grades.hasValue() ? grades.value() : []; track option.code) {
              <option [value]="option.code" [selected]="option.code === filter().grade">{{ option.name }}</option>
            }
          </select>
          <div class="search flex-grow-1">
            <i class="bi bi-search" aria-hidden="true"></i>
            <input type="search" class="form-control" [value]="filter().search" (input)="searchLater(valueOf($event))" [placeholder]="i18n.t('searchStudents')" [attr.aria-label]="i18n.t('searchStudents')" dir="auto" />
          </div>
        </div>
      }
      @if (students.error()) { <app-load-state [error]="students.error()" (retry)="students.reload()" /> }
      @else if (shown(); as result) {
        @if (result.items.length === 0) {
          <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t(narrowed() ? 'noResults' : 'noStudents') }}@if (filtered()) {&ngsp;<button class="btn btn-link p-0 align-baseline" (click)="show({ search: '', grade: '' })">{{ i18n.t('clearFilters') }}</button>}</p>
        } @else {
          <div class="table-responsive border-top" [class.refreshing]="students.isLoading()" [attr.aria-busy]="students.isLoading()">
            <table class="table table-stack align-middle mb-0">
              <tbody>
                @for (student of result.items; track student.kind + student.id) {
                  <tr>
                    <td>
                      <a class="row-link fw-medium" [routerLink]="[student.kind === 'CHILD' ? '/children' : '/users', student.id]"><bdi>{{ student.fullName }}</bdi></a>
                      @if (student.managedBy) { <div class="small text-secondary">{{ i18n.t('managedBy') }} <bdi>{{ student.managedBy }}</bdi></div> }
                    </td>
                    <td><span class="role-tag">{{ i18n.t(student.kind === 'CHILD' ? 'child' : 'role.USER') }}</span></td>
                    <td [attr.data-label]="i18n.t('grade')">@if (student.grade) { {{ student.grade | optionName: (grades.hasValue() ? grades.value() : undefined) }} } @else { – }</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="filter().page" [totalPages]="result.totalPages" (go)="show({ page: $event })" />
        }
      } @else { <app-load-state /> }
    </section>
  `,
})
export class StudentsCard {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private timer?: ReturnType<typeof setTimeout>;
  readonly of = input.required<'users' | 'centers'>();
  readonly id = input.required<string>();

  /** Starts over for another teacher or center. */
  protected readonly filter = linkedSignal({ source: this.id, computation: () => ({ search: '', grade: '', page: 0 }) });
  protected readonly filtered = () => !!(this.filter().search || this.filter().grade);
  protected readonly students = rxResource({
    params: () => ({ of: this.of(), id: this.id(), ...this.filter() }),
    stream: ({ params }) => this.api.students(params.of, params.id, params.page, params.search, params.grade),
  });
  /** The rows stay while the next ones load, so the card does not jump. */
  protected readonly shown = linkedSignal<{ id: string; loaded?: Page<Student> }, Page<Student> | undefined>({
    source: () => ({ id: this.id(), loaded: this.students.hasValue() ? this.students.value() : undefined }),
    computation: ({ id, loaded }, previous) => loaded ?? (previous?.source.id === id ? previous.value : undefined),
  });
  /** Also while all of them load again after the filters are cleared, so the filters do not go away for a moment. */
  protected readonly narrowed = () => this.filtered() || (!!this.shown() && this.students.isLoading());
  protected readonly grades = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('grades') });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  /** Any change but that of the page goes back to the first page. */
  protected show(change: Partial<{ search: string; grade: string; page: number }>): void {
    clearTimeout(this.timer);
    this.filter.update((now) => ({ ...now, page: 0, ...change }));
  }

  protected searchLater(text: string): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.show({ search: text.trim() }), 300);
  }
}
