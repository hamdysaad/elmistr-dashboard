import { Component, booleanAttribute, computed, inject, input, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { ListScope, SessionOverview } from '../core/models';
import { OptionNamePipe } from '../core/option-name.pipe';
import { Pager } from '../core/pager';
import { TextKeyPipe } from '../core/text-key.pipe';
import { SeasonFilter } from './season-filter';
import { SessionDialog } from './session-dialog';

/** The lessons of all teachers, or for a center account those of groups that meet there, or for a teacher their own. */
@Component({
  selector: 'app-sessions',
  imports: [LoadState, OptionNamePipe, Pager, RouterLink, SeasonFilter, SessionDialog, TextKeyPipe],
  template: `
    <h1 class="h3 mb-1">{{ i18n.t('sessions') }}</h1>
    <p class="text-secondary mb-4">{{ i18n.t(mine() ? 'mySessionsHint' : 'sessionsHint') }}</p>
    <div class="card">
      <div class="d-flex flex-wrap gap-3 p-3 border-bottom">
        <div class="status-tabs" role="group" [attr.aria-label]="i18n.t('status')">
          <button [class.active]="!status()" [attr.aria-pressed]="!status()" (click)="filter({ status: null })">{{ i18n.t('all') }}</button>
          @for (option of statuses; track option) {
            <button [class.active]="option === status()" [attr.aria-pressed]="option === status()" (click)="filter({ status: option })">{{ i18n.t('session.' + option | textKey) }}</button>
          }
        </div>
        <select class="form-select role-filter" (change)="filter({ grade: selected($event) })" [attr.aria-label]="i18n.t('grade')">
          <option value="" [selected]="!grade()">{{ i18n.t('allGrades') }}</option>
          @for (option of grades.hasValue() ? grades.value() : []; track option.code) { <option [value]="option.code" [selected]="option.code === grade()">{{ option.name }}</option> }
        </select>
        <label class="d-flex align-items-center gap-2">{{ i18n.t('fromDay') }}<input type="date" class="form-control w-auto" [value]="from() ?? ''" [max]="to() ?? ''" (change)="filter({ from: selected($event) })" /></label>
        <label class="d-flex align-items-center gap-2">{{ i18n.t('toDay') }}<input type="date" class="form-control w-auto" [value]="to() ?? ''" [min]="from() ?? ''" (change)="filter({ to: selected($event) })" /></label>
        <app-season-filter class="mw-100" [seasonId]="season()" [scope]="scope()" (picked)="filter({ season: $event })" />
        <div class="search flex-grow-1">
          <i class="bi bi-search" aria-hidden="true"></i>
          <input type="search" class="form-control" [value]="q() ?? ''" (input)="searchLater($event)" [placeholder]="i18n.t(mine() ? 'searchMyGroups' : 'searchGroups')" [attr.aria-label]="i18n.t(mine() ? 'searchMyGroups' : 'searchGroups')" dir="auto" />
        </div>
      </div>
      @if (sessions.error()) {
        <app-load-state [error]="sessions.error()" (retry)="sessions.reload()" />
      } @else if (shown(); as result) {
        @if (result.totalItems === 0) {
          <div class="empty">
            <i class="bi bi-clock-history" aria-hidden="true"></i>
            <h2 class="h5 mb-0">{{ i18n.t(filtered() ? 'noResults' : 'noSessionsYet') }}</h2>
            @if (filtered()) { <button class="btn btn-outline-secondary" (click)="filter({ q: null, season: null, grade: null, status: null, from: null, to: null })">{{ i18n.t('clearFilters') }}</button> }
          </div>
        } @else {
          <div class="table-responsive" [class.refreshing]="sessions.isLoading()" [attr.aria-busy]="sessions.isLoading()">
            <table class="table table-stack stack-pairs align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">{{ i18n.t('group') }}</th>
                  <th scope="col">{{ i18n.t(mine() ? 'where' : 'role.TEACHER') }}</th>
                  <th scope="col">{{ i18n.t('sessionTime') }}</th>
                  <th scope="col">{{ i18n.t('came') }}</th>
                  <th scope="col">{{ i18n.t('quizAverage') }}</th>
                  <th scope="col">{{ i18n.t('status') }}</th>
                  @if (maySeeStudents()) { <th></th> }
                </tr>
              </thead>
              <tbody>
                @for (row of result.items; track row.session.id) {
                  @let session = row.session;
                  <tr>
                    <td><bdi class="fw-medium">{{ session.group.name }}</bdi><div class="small text-secondary">{{ session.grade | optionName: (grades.hasValue() ? grades.value() : undefined) }}</div></td>
                    <td [attr.data-label]="i18n.t(mine() ? 'where' : 'role.TEACHER')">
                      @if (row.teacher; as teacher) { <a [routerLink]="[atMyCenter() ? '/my-teachers' : '/users', teacher.id]"><bdi>{{ teacher.fullName }}</bdi></a> }
                      <div [class]="mine() ? '' : 'small text-secondary'">@if (session.center; as center) { <bdi>{{ center.name }}</bdi> } @else { {{ i18n.t('place.' + session.place | textKey) }} }</div>
                    </td>
                    <td class="text-nowrap" [attr.data-label]="i18n.t('sessionTime')">{{ i18n.day(session.date) }}<div class="small text-secondary">{{ i18n.time(session.startTime) }} · {{ session.minutes }} {{ i18n.t('minutes') }}</div></td>
                    <td class="text-nowrap" [attr.data-label]="i18n.t('came')">{{ session.presentCount + session.lateCount }} {{ i18n.t('of') }} {{ session.studentCount }}</td>
                    <td class="text-nowrap" [attr.data-label]="i18n.t('quizAverage')">{{ session.quizAverage === null ? '–' : session.quizAverage + ' ' + i18n.t('outOfTen') }}</td>
                    <td [attr.data-label]="i18n.t('status')"><span class="role-tag">{{ i18n.t('session.' + session.status | textKey) }}</span></td>
                    @if (maySeeStudents()) {
                      <td class="text-end"><button class="btn btn-sm btn-outline-secondary" [attr.aria-label]="i18n.t('details') + ': ' + session.group.name + ', ' + i18n.day(session.date)" (click)="open(row)">{{ i18n.t('details') }}</button></td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="pageNumber()" [totalPages]="result.totalPages" [total]="result.totalItems" [size]="result.size" (go)="goTo($event)" (sizeChange)="resize($event)" />
        }
      } @else { <app-load-state /> }
    </div>
    <app-session-dialog [atMyCenter]="atMyCenter()" />
  `,
})
export class SessionsPage extends ListPage {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly dialog = viewChild.required(SessionDialog);

  /** From the route, for a center account. */
  readonly atMyCenter = input(false, { transform: booleanAttribute });
  /** From the route, for a teacher: only their own. */
  readonly mine = input(false, { transform: booleanAttribute });
  protected readonly scope = computed<ListScope>(() => (this.mine() ? 'MINE' : this.atMyCenter() ? 'MY_CENTER' : 'ALL'));
  /** The id of one. */
  readonly season = input<string>();
  readonly grade = input<string>();
  readonly status = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();
  protected readonly statuses = ['RUNNING', 'ENDED'] as const;
  protected readonly filtered = computed(() => !!(this.q() || this.season() || this.grade() || this.status() || this.from() || this.to()));
  protected readonly maySeeStudents = computed(() => this.mine() || this.auth.can(this.atMyCenter() ? 'MY_STUDENTS_READ' : 'MEMBERSHIP_READ'));

  protected readonly sessions = rxResource({
    params: () => ({
      scope: this.scope(),
      filter: { search: this.q() ?? '', seasonId: this.season() ?? '', grade: this.grade() ?? '', status: this.status() ?? '', from: this.from() ?? '', to: this.to() ?? '', page: this.pageNumber(), size: this.size() },
    }),
    stream: ({ params }) => this.api.allSessions(params.filter, params.scope),
  });
  protected readonly shown = this.keepRows(this.sessions);
  protected readonly grades = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('grades') });

  protected open({ session, teacher }: SessionOverview): void {
    const details = !teacher ? this.api.mySession(session.id) : this.atMyCenter() ? this.api.sessionAtMyCenter(session.id) : this.api.session(teacher.id, session.id, false);
    this.dialog().open(session, details);
  }

  protected selected(event: Event): string | null {
    return (event.target as HTMLInputElement | HTMLSelectElement).value || null;
  }
}
