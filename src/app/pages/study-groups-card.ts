import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { CatalogOption, Student } from '../core/models';
import { TextKeyPipe } from '../core/text-key.pipe';
import { GroupDialog } from './group-dialog';

/** The groups a student is in, with the teacher, season and slots of each. The latest season first. */
@Component({
  selector: 'app-study-groups-card',
  imports: [FormsModule, GroupDialog, LoadState, RouterLink, TextKeyPipe],
  template: `
    <section class="card">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 p-4 pb-3">
        <h2 class="h5 mb-0">{{ i18n.t('seasonsAndGroups') }}</h2>
        @if (seasons().length > 0) {
          <select class="form-select form-select-sm w-auto mw-100" [attr.aria-label]="i18n.t('season')" [(ngModel)]="seasonId">
            <option [ngValue]="null">{{ i18n.t('allSeasons') }}</option>
            @for (it of seasons(); track it.season.id) {
              <option [ngValue]="it.season.id">{{ i18n.day(it.season.startDate) }} – {{ i18n.day(it.season.endDate) }} · {{ it.teacher.fullName }}</option>
            }
          </select>
        }
      </div>
      @if (joined.hasValue()) {
        @if (joined.value().length === 0) { <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t('noStudyGroups') }}</p> }
        @else {
          <div class="table-responsive border-top">
            <table class="table table-stack align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">{{ i18n.t('group') }}</th>
                  <th scope="col">{{ i18n.t('season') }}</th>
                  <th scope="col">{{ i18n.t('where') }}</th>
                  <th scope="col">{{ i18n.t('slots') }}</th>
                  <th scope="col">{{ i18n.t('payment') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (it of shown(); track it.group.id) {
                  <tr>
                    <td>
                      <button class="btn btn-link p-0 fw-medium text-start" (click)="dialog.open({ kind: atMyCenter() ? 'TEACHER_AT_MY_CENTER' : 'TEACHER', id: it.teacher.id }, it.group)"><bdi>{{ it.group.name }}</bdi></button>
                      <div class="small"><a [routerLink]="[atMyCenter() ? '/my-teachers' : '/users', it.teacher.id]"><bdi>{{ it.teacher.fullName }}</bdi></a></div>
                    </td>
                    <td [attr.data-label]="i18n.t('season')">
                      <div class="text-nowrap">{{ i18n.day(it.season.startDate) }} –</div>
                      <div class="text-nowrap">{{ i18n.day(it.season.endDate) }}</div>
                      <span class="role-tag">{{ i18n.t('season.' + it.season.status | textKey) }}</span>
                    </td>
                    <td [attr.data-label]="i18n.t('where')">
                      {{ i18n.t('place.' + it.group.place | textKey) }}
                      @if (it.group.center; as center) { <div class="small text-secondary"><bdi>{{ center.name }}</bdi></div> }
                    </td>
                    <td [attr.data-label]="i18n.t('slots')">@for (slot of it.group.slots; track $index) { <div class="text-nowrap">{{ i18n.slot(slot) }}</div> }</td>
                    <td [attr.data-label]="i18n.t('payment')">
                      {{ i18n.t('pays.' + it.paysFor | textKey) }}
                      @if (it.pricePerSession !== null) { <div class="small text-secondary">{{ it.pricePerSession }} {{ i18n.t('perSession') }}</div> }
                      @if (it.paidInCash) { <span class="role-tag">{{ i18n.t('paidInCash') }}</span> }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      } @else { <app-load-state [error]="joined.error()" (retry)="joined.reload()" /> }
    </section>
    <app-group-dialog #dialog [grades]="grades()" />
  `,
})
export class StudyGroupsCard {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly kind = input.required<Student['kind']>();
  readonly id = input.required<string>();
  readonly grades = input<CatalogOption[]>();
  /** For a center account, which sees only the groups that meet there. */
  readonly atMyCenter = input(false);

  protected readonly joined = rxResource({
    params: () => ({ kind: this.kind(), id: this.id(), atMyCenter: this.atMyCenter() }),
    stream: ({ params }) => this.api.studyGroups(params.kind, params.id, params.atMyCenter),
  });

  /** For when something else on the page changed them. */
  reload(): void {
    this.joined.reload();
  }

  private readonly all = computed(() => (this.joined.hasValue() ? this.joined.value() : []));
  /** One entry for each season. */
  protected readonly seasons = computed(() => this.all().filter((it, index, all) => all.findIndex((other) => other.season.id === it.season.id) === index));
  /** Null for all of them, which is also where another student starts. */
  protected readonly seasonId = linkedSignal<string, string | null>({ source: this.id, computation: () => null });
  protected readonly shown = computed(() => this.all().filter((it) => this.seasonId() === null || it.season.id === this.seasonId()));
}
