import { Component, ElementRef, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { CatalogOption, Season, SeasonOwner } from '../core/models';
import { OptionNamePipe } from '../core/option-name.pipe';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';
import { GroupDialog } from './group-dialog';
import { GroupStudentsDialog } from './group-students-dialog';
import { SaveGroupDialog } from './save-group-dialog';
import { SeasonDialog } from './season-dialog';
import { SlotsDialog } from './slots-dialog';

/** What to delete, and how to name it. */
interface Deleting {
  kind: 'seasons' | 'groups' | 'slots';
  id: string;
  name: string;
}

/**
 * The seasons of a teacher or center. In each, slots come first and then groups that take one or more. A teacher also has
 * their groups in the seasons of centers, which are changed at the center.
 */
@Component({
  selector: 'app-seasons-card',
  imports: [FormsModule, GroupDialog, GroupStudentsDialog, LoadState, OptionNamePipe, RouterLink, SaveGroupDialog, SeasonDialog, SlotsDialog, TextKeyPipe],
  template: `
    <section class="card">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 p-4 pb-3">
        <h2 class="h5 mb-0">{{ i18n.t('seasonsAndGroups') }}</h2>
        @if (mayEdit()) { <button class="btn btn-sm btn-primary" (click)="seasonDialog.open(null)"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>{{ i18n.t('addSeason') }}</button> }
      </div>
      @if (!seasons.hasValue()) { <app-load-state [error]="seasons.error()" (retry)="seasons.reload()" /> }
      @else if (chosen(); as season) {
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 px-4 pb-3">
          <div class="d-flex flex-wrap align-items-center gap-2">
            <select class="form-select form-select-sm w-auto" [attr.aria-label]="i18n.t('season')" [ngModel]="season.id" (ngModelChange)="seasonId.set($event)">
              @for (it of seasons.value(); track it.id) { <option [ngValue]="it.id">{{ i18n.day(it.startDate) }} – {{ i18n.day(it.endDate) }}@if (byTeacher() && it.center; as center) {&ngsp;· {{ center.name }}}</option> }
            </select>
            <span class="role-tag">{{ i18n.t('season.' + season.status | textKey) }}</span>
            @if (byTeacher() && season.center; as center) { <span class="role-tag">{{ i18n.t('seasonOf') }} <bdi>{{ center.name }}</bdi></span> }
          </div>
          @if (editable()) {
            <div class="d-flex flex-wrap gap-2">
              <button class="btn btn-sm btn-outline-secondary" (click)="seasonDialog.open(season)">{{ i18n.t('editSeason') }}</button>
              <button class="btn btn-sm btn-outline-secondary" (click)="ask({ kind: 'seasons', id: season.id, name: i18n.day(season.startDate) + ' – ' + i18n.day(season.endDate) })">{{ i18n.t('deleteSeason') }}</button>
            </div>
          }
        </div>
        @if (mayEdit() && byTeacher() && season.center; as center) {
          <p class="text-secondary px-4 mb-3">{{ i18n.t('seasonOfCenterHint') }}@if (auth.can('CENTER_READ')) {&ngsp;<a [routerLink]="['/centers', center.id]">{{ i18n.t('openCenter') }}</a>}</p>
        }
        @if (hasSlots()) {
          <div class="border-top px-4 py-3">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div>
                <h3 class="h6 mb-0">{{ i18n.t('seasonSlots') }}@if (slots.hasValue() && slots.value().length > 0) {&ngsp;<span class="fw-normal text-secondary">· {{ freeCount() }} {{ i18n.t('free') }} {{ i18n.t('of') }} {{ slots.value().length }}</span>}</h3>
                @if (editable()) { <div class="small text-secondary">{{ i18n.t('seasonSlotsHint') }}</div> }
              </div>
              @if (editable()) { <button class="btn btn-sm btn-outline-secondary" (click)="slotsDialog.open(null)">{{ i18n.t('addSlots') }}</button> }
            </div>
            @if (!slots.hasValue()) { <app-load-state [error]="slots.error()" (retry)="slots.reload()" /> }
            @else if (slots.value().length === 0) { <p class="text-secondary mt-2 mb-0">{{ i18n.t('noSlots') }}</p> }
            @else {
              <ul class="slot-list">
                @for (slot of shownSlots(); track slot.id) {
                  <li [class.free]="!slot.group">
                    <div class="flex-grow-1">
                      {{ i18n.slot(slot) }}
                      <div class="small text-secondary">@if (slot.group; as group) { <bdi>{{ group.name }}</bdi> } @else { {{ i18n.t('free') }} }</div>
                    </div>
                    @if (editable()) {
                      <button class="btn btn-sm btn-quiet" [attr.aria-label]="i18n.t('edit') + ': ' + i18n.slot(slot)" (click)="slotsDialog.open(slot)"><i class="bi bi-pencil" aria-hidden="true"></i></button>
                      @if (!slot.group) { <button class="btn btn-sm btn-quiet" [attr.aria-label]="i18n.t('delete') + ': ' + i18n.slot(slot)" (click)="ask({ kind: 'slots', id: slot.id, name: i18n.slot(slot) })"><i class="bi bi-trash3" aria-hidden="true"></i></button> }
                    }
                  </li>
                }
              </ul>
              @if (slots.value().length > SHORT_LIST) {
                <button class="btn btn-sm btn-link px-0" [attr.aria-expanded]="allSlots()" (click)="allSlots.set(!allSlots())">{{ i18n.t(allSlots() ? 'showLess' : 'showAll') }}</button>
              }
            }
          </div>
        }
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 border-top px-4 py-3">
          <h3 class="h6 mb-0">{{ i18n.t('groups') }}</h3>
          @if (editable()) { <button class="btn btn-sm btn-outline-secondary" [disabled]="!slots.hasValue()" (click)="freeCount() === 0 ? slotsDialog.open(null, true) : saveDialog.open(null)">{{ i18n.t('addGroup') }}</button> }
        </div>
        @if (!details.hasValue()) { <app-load-state [error]="details.error()" (retry)="details.reload()" /> }
        @else if (details.value().groups.length === 0) { <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t('noGroups') }}</p> }
        @else {
          <div class="table-responsive border-top">
            <table class="table table-stack align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">{{ i18n.t('group') }}</th>
                  <th scope="col">{{ i18n.t(byTeacher() ? 'where' : 'role.TEACHER') }}</th>
                  <th scope="col">{{ i18n.t('slots') }}</th>
                  <th scope="col">{{ i18n.t('students') }}</th>
                  <th scope="col">{{ i18n.t('sessionsHeld') }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (group of details.value().groups; track group.id; let index = $index) {
                  <tr>
                    <td>
                      <button class="btn btn-link p-0 fw-medium text-start" (click)="groupDialog.open(owner(), group)"><bdi>{{ group.name }}</bdi></button>
                      <div class="small text-secondary">{{ group.grade | optionName: grades() }}</div>
                    </td>
                    @if (byTeacher()) {
                      <td [attr.data-label]="i18n.t('where')">
                        {{ i18n.t('place.' + group.place | textKey) }}
                        @if (group.center; as center) { <div class="small text-secondary"><bdi>{{ center.name }}</bdi></div> }
                      </td>
                    } @else {
                      <td [attr.data-label]="i18n.t('role.TEACHER')"><a [routerLink]="[owner().kind === 'MY_CENTER' ? '/my-teachers' : '/users', group.teacher.id]"><bdi>{{ group.teacher.fullName }}</bdi></a></td>
                    }
                    <td [attr.data-label]="i18n.t('slots')">
                      @for (slot of group.slots.slice(0, 3); track $index) { <div class="text-nowrap">{{ i18n.slot(slot) }}</div> }
                      @if (group.slots.length > 3) { <div class="small text-secondary">+{{ group.slots.length - 3 }} {{ i18n.t('more') }}</div> }
                    </td>
                    <td class="text-nowrap" [attr.data-label]="i18n.t('students')">{{ group.studentCount }} {{ i18n.t('of') }} {{ group.seats }}</td>
                    @let done = details.value().groupProgress[index].progress;
                    <td [attr.data-label]="i18n.t('sessionsHeld')">{{ done.sessionCount }}@if (done.attendancePercent !== null) { <div class="small text-secondary text-nowrap">{{ done.attendancePercent }}% {{ i18n.t('studentsCame') }}</div> }</td>
                    <td class="text-end">
                      @if (editable()) {
                        <div class="d-inline-flex flex-wrap justify-content-end gap-2">
                          @if (mayEditStudents()) { <button class="btn btn-sm btn-outline-secondary" [attr.aria-label]="i18n.t('students') + ': ' + group.name" (click)="studentsDialog.open(group)">{{ i18n.t('students') }}</button> }
                          <button class="btn btn-sm btn-outline-secondary" [attr.aria-label]="i18n.t('edit') + ': ' + group.name" (click)="saveDialog.open(group)">{{ i18n.t('edit') }}</button>
                          <button class="btn btn-sm btn-outline-secondary" [attr.aria-label]="i18n.t('delete') + ': ' + group.name" (click)="ask({ kind: 'groups', id: group.id, name: group.name })">{{ i18n.t('delete') }}</button>
                        </div>
                      } @else { <button class="btn btn-sm btn-outline-secondary" [attr.aria-label]="i18n.t('details') + ': ' + group.name" (click)="groupDialog.open(owner(), group)">{{ i18n.t('details') }}</button> }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      } @else { <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t(mayEdit() ? 'noOwnSeasons' : 'noSeasons') }}</p> }
    </section>
    <app-group-dialog #groupDialog [grades]="grades()" />
    <app-season-dialog #seasonDialog [owner]="owner()" (saved)="reload($event)" />
    <app-slots-dialog #slotsDialog [owner]="owner()" [seasonId]="chosen()?.id ?? ''" [firstDay]="chosen()?.startDate ?? ''" [lastDay]="chosen()?.endDate ?? ''" (saved)="reload(); $event && saveDialog.open(null)" />
    <app-save-group-dialog #saveDialog [owner]="owner()" [seasonId]="chosen()?.id ?? ''" [slots]="slots.hasValue() ? slots.value() : []" [grades]="grades()" (saved)="reload()" />
    <app-group-students-dialog #studentsDialog [owner]="owner()" (changed)="reload()" />
    <dialog #confirm aria-labelledby="delete-from-season-title">
      @if (deleting(); as record) {
        <div class="p-4">
          <h2 id="delete-from-season-title" class="h5">{{ i18n.t(record.kind === 'groups' ? 'deleteGroupQuestion' : record.kind === 'slots' ? 'deleteSlotQuestion' : 'deleteSeasonQuestion') }}</h2>
          <p class="mb-1"><bdi>{{ record.name }}</bdi></p>
          @if (record.kind !== 'slots') { <p class="text-secondary mb-0">{{ i18n.t('deleteKeeps') }}</p> }
        </div>
        <div class="dialog-footer">
          <button class="btn btn-outline-secondary" (click)="confirm.close()">{{ i18n.t('cancel') }}</button>
          <button class="btn btn-danger" [disabled]="busy()" (click)="remove(record)">{{ i18n.t('delete') }}</button>
        </div>
      }
    </dialog>
  `,
})
export class SeasonsCard {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  /** A season that a link asks for, such as one in the list of groups. */
  private readonly asked = inject(ActivatedRoute).snapshot.queryParamMap.get('season');
  readonly owner = input.required<SeasonOwner>();
  readonly grades = input<CatalogOption[]>();
  /** Off for a teacher whom this admin may not change. */
  readonly allowed = input(true);
  private readonly confirm = viewChild.required<ElementRef<HTMLDialogElement>>('confirm');

  protected readonly byTeacher = computed(() => this.owner().kind === 'TEACHER' || this.owner().kind === 'TEACHER_AT_MY_CENTER');
  protected readonly mayEdit = computed(() => {
    const { kind } = this.owner();
    return this.allowed() && kind !== 'TEACHER_AT_MY_CENTER' && this.auth.can(kind === 'MY_CENTER' ? 'MY_CENTER_UPDATE' : 'SEASON_UPDATE');
  });
  protected readonly mayEditStudents = computed(() =>
    this.owner().kind === 'MY_CENTER' ? this.auth.can('MY_STUDENTS_READ') && this.auth.can('MY_STUDENTS_UPDATE') : this.auth.can('MEMBERSHIP_READ') && this.auth.can('MEMBERSHIP_UPDATE'),
  );

  protected readonly seasons = rxResource({ params: () => this.owner(), stream: ({ params }) => this.api.seasons(params) });
  private readonly all = computed(() => (this.seasons.hasValue() ? this.seasons.value() : []));
  /** Stays the same when the list is loaded again. Starts with the teacher's own one going on now, then that of a center, or the latest when there is none. */
  protected readonly seasonId = linkedSignal<Season[], string | undefined>({
    source: () => this.all(),
    computation: (all, previous) => {
      if (all.some((it) => it.id === previous?.value)) return previous!.value;
      return (all.find((it) => it.id === this.asked) ?? all.find((it) => isCurrent(it) && !it.center) ?? all.find(isCurrent) ?? all.at(0))?.id;
    },
  });
  protected readonly chosen = computed(() => this.all().find((it) => it.id === this.seasonId()));
  /** A season that has ended can only be read. */
  protected readonly editable = computed(() => this.mayEdit() && this.chosen()?.status === 'OPEN' && !(this.byTeacher() && this.chosen()?.center));
  /** A teacher's groups in the season of a center show their own times, but the other slots are not the teacher's. */
  protected readonly hasSlots = computed(() => this.owner().kind !== 'TEACHER_AT_MY_CENTER' && !(this.byTeacher() && this.chosen()?.center));

  private readonly shownSeason = computed(() => this.chosen()?.id);
  protected readonly details = rxResource({
    params: () => (this.shownSeason() ? { owner: this.owner(), id: this.shownSeason()! } : undefined),
    stream: ({ params }) => this.api.season(params.owner, params.id),
  });
  protected readonly slots = rxResource({
    params: () => (this.shownSeason() && this.hasSlots() ? { owner: this.owner(), id: this.shownSeason()! } : undefined),
    stream: ({ params }) => this.api.seasonSlots(params.owner, params.id),
  });
  protected readonly freeCount = computed(() => (this.slots.hasValue() ? this.slots.value().filter((it) => !it.group).length : 0));
  protected readonly SHORT_LIST = 6;
  protected readonly allSlots = signal(false);
  /** A long list starts with only the first few, the free ones before the others. */
  protected readonly shownSlots = computed(() => {
    const all = this.slots.hasValue() ? this.slots.value() : [];
    if (this.allSlots() || all.length <= this.SHORT_LIST) return all;
    return [...all.filter((it) => !it.group), ...all.filter((it) => it.group)].slice(0, this.SHORT_LIST);
  });

  protected readonly deleting = signal<Deleting | null>(null);
  protected readonly busy = signal(false);

  /** With [seasonId], also shows that season. */
  protected async reload(seasonId?: string): Promise<void> {
    try {
      this.seasons.set(await firstValueFrom(this.api.seasons(this.owner())));
      if (seasonId) this.seasonId.set(seasonId);
      this.details.reload();
      this.slots.reload();
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
    }
  }

  protected ask(record: Deleting): void {
    this.deleting.set(record);
    this.confirm().nativeElement.showModal();
  }

  protected async remove(record: Deleting): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.deleteFromSeason(this.owner(), record.kind, record.id));
      this.toast.show(this.i18n.t('deleted'));
      await this.reload();
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      this.busy.set(false);
      this.confirm().nativeElement.close();
    }
  }
}

/** An open season may also be one that has not started. */
function isCurrent(season: Season): boolean {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
  return season.status === 'OPEN' && season.startDate <= today;
}
