import { Component, computed, inject, input, linkedSignal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { CatalogOption, TeachingSession } from '../core/models';
import { OptionNamePipe } from '../core/option-name.pipe';
import { TextKeyPipe } from '../core/text-key.pipe';
import { GroupDialog } from './group-dialog';

/** A teacher's sessions, the groups in the chosen one, and who is in each group. Only the teacher changes them, in the app. */
@Component({
  selector: 'app-sessions-card',
  imports: [FormsModule, GroupDialog, LoadState, OptionNamePipe, TextKeyPipe],
  template: `
    <section class="card">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 p-4 pb-3">
        <h2 class="h5 mb-0">{{ i18n.t('sessionsAndGroups') }}</h2>
        @if (chosen(); as session) {
          <div class="d-flex flex-wrap align-items-center gap-2">
            <span class="role-tag">{{ i18n.t('session.' + session.status | textKey) }}</span>
            <select class="form-select form-select-sm w-auto" [attr.aria-label]="i18n.t('session')" [ngModel]="session.id" (ngModelChange)="sessionId.set($event)">
              @for (it of sessions.value(); track it.id) { <option [ngValue]="it.id">{{ i18n.day(it.startDate) }} – {{ i18n.day(it.endDate) }}</option> }
            </select>
          </div>
        }
      </div>
      @if (!sessions.hasValue()) { <app-load-state [error]="sessions.error()" (retry)="sessions.reload()" /> }
      @else if (!chosen()) { <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t('noSessions') }}</p> }
      @else if (!details.hasValue()) { <app-load-state [error]="details.error()" (retry)="details.reload()" /> }
      @else if (details.value().groups.length === 0) { <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t('noGroups') }}</p> }
      @else {
        <div class="table-responsive border-top">
          <table class="table table-stack align-middle mb-0">
            <thead>
              <tr>
                <th scope="col">{{ i18n.t('group') }}</th>
                <th scope="col">{{ i18n.t('where') }}</th>
                <th scope="col">{{ i18n.t('slots') }}</th>
                <th scope="col">{{ i18n.t('students') }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (group of details.value().groups; track group.id) {
                <tr>
                  <td>
                    <button class="btn btn-link p-0 fw-medium text-start" (click)="dialog().open(teacherId(), group)"><bdi>{{ group.name }}</bdi></button>
                    <div class="small text-secondary">{{ group.grade | optionName: grades() }}</div>
                  </td>
                  <td [attr.data-label]="i18n.t('where')">
                    {{ i18n.t('place.' + group.place | textKey) }}
                    @if (group.center; as center) { <div class="small text-secondary"><bdi>{{ center.name }}</bdi></div> }
                  </td>
                  <td [attr.data-label]="i18n.t('slots')">
                    @for (slot of group.slots.slice(0, 3); track $index) { <div class="text-nowrap">{{ i18n.slot(slot) }}</div> }
                    @if (group.slots.length > 3) { <div class="small text-secondary">+{{ group.slots.length - 3 }} {{ i18n.t('more') }}</div> }
                  </td>
                  <td class="text-nowrap" [attr.data-label]="i18n.t('students')">{{ group.studentCount }} {{ i18n.t('of') }} {{ group.seats }}</td>
                  <td class="text-end">
                    <button class="btn btn-sm btn-outline-secondary" [attr.aria-label]="i18n.t('details') + ': ' + group.name" (click)="dialog().open(teacherId(), group)">{{ i18n.t('details') }}</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
    <app-group-dialog [grades]="grades()" [atMyCenter]="atMyCenter()" />
  `,
})
export class SessionsCard {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly teacherId = input.required<number>();
  readonly grades = input<CatalogOption[]>();
  /** For a center account, which sees only what its teacher has there. */
  readonly atMyCenter = input(false);
  protected readonly dialog = viewChild.required(GroupDialog);

  protected readonly sessions = rxResource({ params: () => this.teacherId(), stream: ({ params }) => this.api.sessions(params, this.atMyCenter()) });
  private readonly all = computed(() => (this.sessions.hasValue() ? this.sessions.value() : []));
  /** Starts with the one going on now, or the latest when there is none. */
  protected readonly sessionId = linkedSignal(() => (this.all().find(isCurrent) ?? this.all().at(0))?.id);
  protected readonly chosen = computed(() => this.all().find((it) => it.id === this.sessionId()));
  protected readonly details = rxResource({
    params: () => (this.chosen() ? { teacher: this.teacherId(), session: this.chosen()!.id } : undefined),
    stream: ({ params }) => this.api.session(params.teacher, params.session, this.atMyCenter()),
  });
}

/** An open session may also be one that has not started. */
function isCurrent(session: TeachingSession): boolean {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
  return session.status === 'OPEN' && session.startDate <= today;
}
