import { Component, DestroyRef, computed, inject, input, linkedSignal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { Page, TeacherSessionFilter, TeachingSession } from '../core/models';
import { OptionNamePipe } from '../core/option-name.pipe';
import { Pager } from '../core/pager';
import { TextKeyPipe } from '../core/text-key.pipe';
import { SessionDialog } from './session-dialog';

/** The lessons a teacher started, and who came to each for those who may see them. Only the teacher changes them, in the app. */
@Component({
  selector: 'app-sessions-card',
  imports: [LoadState, OptionNamePipe, Pager, SessionDialog, TextKeyPipe],
  template: `
    <section class="card">
      <h2 class="h5 p-4 pb-3 mb-0">{{ i18n.t('sessions') }}@if (shown(); as result) {&ngsp;<span class="fw-normal text-secondary">· {{ result.totalItems }}</span>}</h2>
      @if (narrowed() || shown()?.totalItems) {
        <div class="d-flex flex-wrap gap-3 px-4 pb-3">
          <select class="form-select role-filter" [attr.aria-label]="i18n.t('grade')" (change)="show({ grade: valueOf($event) })">
            <option value="" [selected]="!filter().grade">{{ i18n.t('allGrades') }}</option>
            @for (option of grades.hasValue() ? grades.value() : []; track option.code) {
              <option [value]="option.code" [selected]="option.code === filter().grade">{{ option.name }}</option>
            }
          </select>
          <label class="d-flex align-items-center gap-2">{{ i18n.t('fromDay') }}<input type="date" class="form-control w-auto" [value]="filter().from" [max]="filter().to" (change)="show({ from: valueOf($event) })" /></label>
          <label class="d-flex align-items-center gap-2">{{ i18n.t('toDay') }}<input type="date" class="form-control w-auto" [value]="filter().to" [min]="filter().from" (change)="show({ to: valueOf($event) })" /></label>
          <div class="search flex-grow-1">
            <i class="bi bi-search" aria-hidden="true"></i>
            <input type="search" class="form-control" [value]="filter().search" (input)="searchLater(valueOf($event))" [placeholder]="i18n.t('searchGroupNames')" [attr.aria-label]="i18n.t('searchGroupNames')" dir="auto" />
          </div>
        </div>
      }
      @if (sessions.error()) { <app-load-state [error]="sessions.error()" (retry)="sessions.reload()" /> }
      @else if (shown(); as result) {
        @if (result.items.length === 0) {
          <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t(narrowed() ? 'noResults' : 'noSessions') }}@if (filtered()) {&ngsp;<button class="btn btn-link p-0 align-baseline" (click)="show(ALL)">{{ i18n.t('clearFilters') }}</button>}</p>
        } @else {
          <div class="table-responsive border-top" [class.refreshing]="sessions.isLoading()" [attr.aria-busy]="sessions.isLoading()">
            <table class="table table-stack align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">{{ i18n.t('group') }}</th>
                  <th scope="col">{{ i18n.t('sessionTime') }}</th>
                  <th scope="col">{{ i18n.t('came') }}</th>
                  <th scope="col">{{ i18n.t('status') }}</th>
                  @if (maySeeStudents()) { <th></th> }
                </tr>
              </thead>
              <tbody>
                @for (it of result.items; track it.id) {
                  <tr>
                    <td><bdi class="fw-medium">{{ it.group.name }}</bdi><div class="small text-secondary">{{ it.grade | optionName: (grades.hasValue() ? grades.value() : undefined) }}</div></td>
                    <td [attr.data-label]="i18n.t('sessionTime')">{{ i18n.day(it.date) }}<div class="small text-secondary">{{ i18n.time(it.startTime) }}</div></td>
                    <td class="text-nowrap" [attr.data-label]="i18n.t('came')">{{ it.presentCount + it.lateCount }} {{ i18n.t('of') }} {{ it.studentCount }}</td>
                    <td [attr.data-label]="i18n.t('status')"><span class="role-tag">{{ i18n.t('session.' + it.status | textKey) }}</span></td>
                    @if (maySeeStudents()) {
                      <td class="text-end">
                        <button class="btn btn-sm btn-outline-secondary" [attr.aria-label]="i18n.t('details') + ': ' + it.group.name + ', ' + i18n.day(it.date)" (click)="open(it)">{{ i18n.t('details') }}</button>
                      </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="filter().page" [totalPages]="result.totalPages" (go)="show({ page: $event })" />
        }
      } @else { <app-load-state /> }
    </section>
    <app-session-dialog [atMyCenter]="atMyCenter()" />
  `,
})
export class SessionsCard {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(Auth);
  private readonly api = inject(Api);
  readonly teacherId = input.required<string>();
  /** For a center account, which sees only the groups that meet there. */
  readonly atMyCenter = input(false);
  private readonly dialog = viewChild.required(SessionDialog);

  protected readonly maySeeStudents = computed(() => this.auth.can(this.atMyCenter() ? 'MY_STUDENTS_READ' : 'MEMBERSHIP_READ'));
  protected readonly ALL: TeacherSessionFilter = { search: '', grade: '', from: '', to: '', page: 0 };
  private timer?: ReturnType<typeof setTimeout>;
  /** Starts over for another teacher. */
  protected readonly filter = linkedSignal({ source: this.teacherId, computation: () => this.ALL });
  protected readonly filtered = computed(() => {
    const { search, grade, from, to } = this.filter();
    return !!(search || grade || from || to);
  });
  protected readonly sessions = rxResource({
    params: () => ({ teacher: this.teacherId(), filter: this.filter() }),
    stream: ({ params }) => this.api.sessions(params.teacher, params.filter, this.atMyCenter()),
  });
  /** The rows stay while the next ones load, so the card does not jump. */
  protected readonly shown = linkedSignal<{ id: string; loaded?: Page<TeachingSession> }, Page<TeachingSession> | undefined>({
    source: () => ({ id: this.teacherId(), loaded: this.sessions.hasValue() ? this.sessions.value() : undefined }),
    computation: ({ id, loaded }, previous) => loaded ?? (previous?.source.id === id ? previous.value : undefined),
  });
  /** Also while all of them load again after the filters are cleared, so the filters do not go away for a moment. */
  protected readonly narrowed = () => this.filtered() || (!!this.shown() && this.sessions.isLoading());
  protected readonly grades = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('grades') });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  /** Any change but that of the page goes back to the first page. */
  protected show(change: Partial<TeacherSessionFilter>): void {
    clearTimeout(this.timer);
    this.filter.update((now) => ({ ...now, page: 0, ...change }));
  }

  protected searchLater(text: string): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.show({ search: text.trim() }), 300);
  }

  protected open(session: TeachingSession): void {
    this.dialog().open(session, this.api.session(this.teacherId(), session.id, this.atMyCenter()));
  }
}
