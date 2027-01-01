import { Component, booleanAttribute, computed, inject, input, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { GroupOverview, ListScope } from '../core/models';
import { OptionNamePipe } from '../core/option-name.pipe';
import { Pager } from '../core/pager';
import { SortHeader } from '../core/sort-header';
import { TextKeyPipe } from '../core/text-key.pipe';
import { GroupDialog } from './group-dialog';
import { SeasonFilter } from './season-filter';

/** The groups of all teachers, or for a center account those that meet there, or for a teacher their own. They are changed in their season. */
@Component({
  selector: 'app-groups',
  imports: [GroupDialog, LoadState, OptionNamePipe, Pager, RouterLink, SeasonFilter, SortHeader, TextKeyPipe],
  template: `
    <header class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
      <div>
        <h1 class="h3 mb-1">{{ i18n.t('groups') }}</h1>
        <p class="text-secondary mb-0">{{ i18n.t(mine() ? 'myTeachingGroupsHint' : atMyCenter() ? 'myGroupsHint' : 'groupsHint') }}</p>
      </div>
      @if (atMyCenter()) { <a class="btn btn-outline-secondary" routerLink="/my-seasons">{{ i18n.t('mySeasons') }}</a> }
    </header>
    <div class="card">
      <div class="d-flex flex-wrap gap-3 p-3 border-bottom">
        <div class="status-tabs" role="group" [attr.aria-label]="i18n.t('season')">
          <button [class.active]="!status()" [attr.aria-pressed]="!status()" (click)="filter({ status: null })">{{ i18n.t('all') }}</button>
          @for (option of statuses; track option) {
            <button [class.active]="option === status()" [attr.aria-pressed]="option === status()" (click)="filter({ status: option })">{{ i18n.t('season.' + option | textKey) }}</button>
          }
        </div>
        <select class="form-select role-filter" (change)="filter({ grade: selected($event) })" [attr.aria-label]="i18n.t('grade')">
          <option value="" [selected]="!grade()">{{ i18n.t('allGrades') }}</option>
          @for (option of gradeNames() ?? []; track option.code) { <option [value]="option.code" [selected]="option.code === grade()">{{ option.name }}</option> }
        </select>
        <app-season-filter class="mw-100" [seasonId]="season()" [scope]="scope()" (picked)="filter({ season: $event })" />
        <div class="search flex-grow-1">
          <i class="bi bi-search" aria-hidden="true"></i>
          <input type="search" class="form-control" [value]="q() ?? ''" (input)="searchLater($event)" [placeholder]="i18n.t(mine() ? 'searchMyGroups' : 'searchGroups')" [attr.aria-label]="i18n.t(mine() ? 'searchMyGroups' : 'searchGroups')" dir="auto" />
        </div>
      </div>
      @if (groups.error()) {
        <app-load-state [error]="groups.error()" (retry)="groups.reload()" />
      } @else if (shown(); as result) {
        @if (result.totalItems === 0) {
          <div class="empty">
            <i class="bi bi-collection" aria-hidden="true"></i>
            <h2 class="h5 mb-0">{{ i18n.t(filtered() ? 'noResults' : 'noGroupsYet') }}</h2>
            @if (filtered()) { <button class="btn btn-outline-secondary" (click)="filter({ q: null, season: null, grade: null, status: null })">{{ i18n.t('clearFilters') }}</button> }
          </div>
        } @else {
          <div class="table-responsive" [class.refreshing]="groups.isLoading()" [attr.aria-busy]="groups.isLoading()">
            <table class="table table-stack stack-pairs align-middle mb-0">
              <thead>
                <tr>
                  <th appSort="name" [current]="sort()" (sortChange)="filter({ sort: $event })">{{ i18n.t('group') }}</th>
                  <th scope="col">{{ i18n.t(mine() ? 'where' : 'role.TEACHER') }}</th>
                  <th scope="col">{{ i18n.t('season') }}</th>
                  <th scope="col">{{ i18n.t('slots') }}</th>
                  <th scope="col">{{ i18n.t('students') }}</th>
                  <th scope="col">{{ i18n.t('sessionsHeld') }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (row of result.items; track row.group.id) {
                  @let group = row.group;
                  <tr>
                    <td>
                      <button class="btn btn-link p-0 fw-medium text-start" (click)="open(row)"><bdi>{{ group.name }}</bdi></button>
                      <div class="small text-secondary">{{ group.grade | optionName: gradeNames() }}</div>
                    </td>
                    <td [attr.data-label]="i18n.t(mine() ? 'where' : 'role.TEACHER')">
                      @if (!mine()) { <a [routerLink]="[atMyCenter() ? '/my-teachers' : '/users', group.teacher.id]"><bdi>{{ group.teacher.fullName }}</bdi></a> }
                      <div [class]="mine() ? '' : 'small text-secondary'">@if (group.center; as center) { <bdi>{{ center.name }}</bdi> } @else { {{ i18n.t('place.' + group.place | textKey) }} }</div>
                    </td>
                    <td [attr.data-label]="i18n.t('season')">
                      <span class="text-nowrap">{{ i18n.day(row.season.startDate) }} –</span>&ngsp;<span class="text-nowrap">{{ i18n.day(row.season.endDate) }}</span>
                      <div class="small text-secondary">
                        {{ i18n.t('season.' + row.season.status | textKey) }}
                        @if (row.seasonCenter; as center) { · {{ i18n.t('seasonOf') }} <bdi>{{ center.name }}</bdi> }
                      </div>
                    </td>
                    <td [attr.data-label]="i18n.t('slots')">
                      @for (slot of group.slots.slice(0, 2); track slot.id) { <div class="small">{{ i18n.slot(slot) }}</div> }
                      @if (group.slots.length > 2) { <div class="small text-secondary">+{{ group.slots.length - 2 }} {{ i18n.t('more') }}</div> }
                    </td>
                    <td class="text-nowrap" [attr.data-label]="i18n.t('students')">{{ group.studentCount }} {{ i18n.t('of') }} {{ group.seats }}</td>
                    <td [attr.data-label]="i18n.t('sessionsHeld')">{{ row.progress.sessionCount }}@if (row.progress.attendancePercent !== null) { <div class="small text-secondary text-nowrap">{{ row.progress.attendancePercent }}% {{ i18n.t('studentsCame') }}</div> }</td>
                    <td class="text-end">
                      <div class="d-inline-flex gap-2">
                        <button class="btn btn-sm btn-outline-secondary" [attr.aria-label]="i18n.t('details') + ': ' + group.name" (click)="open(row)">{{ i18n.t('details') }}</button>
                        @if (seasonLink(row); as link) { <a class="btn btn-sm btn-outline-secondary" [attr.aria-label]="i18n.t('manage') + ': ' + group.name" [routerLink]="link" [queryParams]="{ season: row.season.id }">{{ i18n.t('manage') }}</a> }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="pageNumber()" [totalPages]="result.totalPages" [total]="result.totalItems" [size]="result.size" (go)="goTo($event)" (sizeChange)="resize($event)" />
        }
      } @else { <app-load-state /> }
    </div>
    <app-group-dialog [grades]="gradeNames()" />
  `,
})
export class GroupsPage extends ListPage {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly dialog = viewChild.required(GroupDialog);

  /** From the route, for a center account. */
  readonly atMyCenter = input(false, { transform: booleanAttribute });
  /** From the route, for a teacher: only their own. */
  readonly mine = input(false, { transform: booleanAttribute });
  protected readonly scope = computed<ListScope>(() => (this.mine() ? 'MINE' : this.atMyCenter() ? 'MY_CENTER' : 'ALL'));
  readonly grade = input<string>();
  /** The id of one. */
  readonly season = input<string>();
  readonly status = input<string>();
  protected readonly statuses = ['OPEN', 'SAVED'] as const;
  protected readonly filtered = computed(() => !!(this.q() || this.season() || this.grade() || this.status()));

  private readonly grades = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('grades') });
  protected readonly gradeNames = computed(() => (this.grades.hasValue() ? this.grades.value() : undefined));
  protected readonly groups = rxResource({
    params: () => ({
      scope: this.scope(),
      filter: { search: this.q() ?? '', seasonId: this.season() ?? '', grade: this.grade() ?? '', status: this.status() ?? '', sort: this.sort() ?? '', page: this.pageNumber(), size: this.size() },
    }),
    stream: ({ params }) => this.api.allGroups(params.filter, params.scope),
  });
  protected readonly shown = this.keepRows(this.groups);

  protected open({ group }: GroupOverview): void {
    this.dialog().open(this.mine() ? { kind: 'ME' } : this.atMyCenter() ? { kind: 'MY_CENTER' } : { kind: 'TEACHER', id: group.teacher.id }, group);
  }

  /** Where this person can change the group. A center cannot change those in a teacher's own season. */
  protected seasonLink({ group, season, seasonCenter }: GroupOverview): string[] | null {
    if (season.status !== 'OPEN' || this.mine()) return null;
    if (this.atMyCenter()) return seasonCenter && this.auth.can('MY_CENTER_UPDATE') ? ['/my-seasons'] : null;
    if (!this.auth.can('SEASON_UPDATE')) return null;
    if (!seasonCenter) return ['/users', group.teacher.id];
    return this.auth.can('CENTER_READ') ? ['/centers', seasonCenter.id] : null;
  }

  protected selected(event: Event): string | null {
    return (event.target as HTMLSelectElement).value || null;
  }
}
