import { Component, ElementRef, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { CatalogOption, TeachingGroup, TeachingSession } from '../core/models';
import { OptionNamePipe } from '../core/option-name.pipe';
import { TextKeyPipe } from '../core/text-key.pipe';

/** A teacher's sessions, the groups in the chosen one, and who is in each group. Only the teacher changes them, in the app. */
@Component({
  selector: 'app-sessions-card',
  imports: [FormsModule, LoadState, OptionNamePipe, RouterLink, TextKeyPipe],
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
          <table class="table align-middle mb-0">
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
                    <bdi class="fw-medium">{{ group.name }}</bdi>
                    <div class="small text-secondary">{{ group.grade | optionName: grades() }}</div>
                  </td>
                  <td>
                    {{ i18n.t('place.' + group.place | textKey) }}
                    @if (group.center; as center) { <div class="small text-secondary"><bdi>{{ center.name }}</bdi></div> }
                  </td>
                  <td>
                    @for (slot of group.slots.slice(0, 3); track $index) { <div class="text-nowrap">{{ i18n.slot(slot) }}</div> }
                    @if (group.slots.length > 3) { <div class="small text-secondary">+{{ group.slots.length - 3 }} {{ i18n.t('more') }}</div> }
                  </td>
                  <td class="text-nowrap">{{ group.studentCount }} {{ i18n.t('of') }} {{ group.seats }}</td>
                  <td class="text-end">
                    <button class="btn btn-sm btn-outline-secondary" [attr.aria-label]="i18n.t('details') + ': ' + group.name" (click)="open(group)">{{ i18n.t('details') }}</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>

    <dialog #dialog aria-labelledby="group-title" (close)="shown.set(null)">
      <div class="p-4">
        @if (shown(); as group) {
          <h2 id="group-title" class="h5 mb-3"><bdi>{{ group.name }}</bdi></h2>
          <dl class="details" style="grid-template-columns: 1fr 1fr">
            <div><dt>{{ i18n.t('grade') }}</dt><dd>{{ group.grade | optionName: grades() }}</dd></div>
            <div>
              <dt>{{ i18n.t('where') }}</dt>
              <dd>{{ i18n.t('place.' + group.place | textKey) }}@if (group.center; as center) { <div class="small text-secondary"><bdi>{{ center.name }}</bdi></div> }</dd>
            </div>
            <div><dt>{{ i18n.t('seatsTaken') }}</dt><dd>{{ group.studentCount }} {{ i18n.t('of') }} {{ group.seats }}</dd></div>
            <div><dt>{{ i18n.t('oneSession') }}</dt><dd>@if (group.price; as price) { {{ price.oneSession }} {{ i18n.t('egp') }} } @else { – }</dd></div>
          </dl>
          <h3 class="h6 mt-4 mb-2">{{ i18n.t('slots') }}</h3>
          <ul class="list-unstyled mb-0">
            @for (slot of group.slots; track $index) { <li class="py-2 border-top">{{ i18n.slot(slot) }}</li> }
          </ul>
        }
        @if (maySeeStudents()) {
          <h3 class="h6 mt-4 mb-2">{{ i18n.t('students') }}</h3>
          @if (students.hasValue()) {
            <ul class="list-unstyled mb-0">
              @for (student of students.value().students; track student.kind + student.id) {
                <li class="d-flex justify-content-between align-items-start gap-3 py-2 border-top">
                  <div>
                    @if (!atMyCenter() && (student.kind === 'USER' || auth.can('CHILD_READ'))) {
                      <a class="row-link fw-medium" [routerLink]="[student.kind === 'CHILD' ? '/children' : '/users', student.id]" (click)="dialog.close()"><bdi>{{ student.fullName }}</bdi></a>
                    } @else { <bdi class="fw-medium">{{ student.fullName }}</bdi> }
                    <div class="small text-secondary">
                      {{ i18n.t('pays.' + student.paysFor | textKey) }}@if (student.pricePerSession !== null) {&ngsp;· {{ student.pricePerSession }} {{ i18n.t('perSession') }} }
                    </div>
                  </div>
                  @if (student.paidInCash) { <span class="role-tag">{{ i18n.t('paidInCash') }}</span> }
                </li>
              } @empty { <li class="text-secondary">{{ i18n.t('noStudents') }}</li> }
            </ul>
          } @else { <app-load-state [error]="students.error()" (retry)="students.reload()" /> }
        }
      </div>
      <div class="dialog-footer"><button class="btn btn-outline-secondary" (click)="dialog.close()">{{ i18n.t('close') }}</button></div>
    </dialog>
  `,
})
export class SessionsCard {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  readonly teacherId = input.required<number>();
  readonly grades = input<CatalogOption[]>();
  /** For a center account, which sees only what its teacher has there. It may not open every student, so their names are not links. */
  readonly atMyCenter = input(false);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly sessions = rxResource({ params: () => this.teacherId(), stream: ({ params }) => this.api.sessions(params, this.atMyCenter()) });
  private readonly all = computed(() => (this.sessions.hasValue() ? this.sessions.value() : []));
  /** Starts with the one going on now, or the latest when there is none. */
  protected readonly sessionId = linkedSignal(() => (this.all().find(isCurrent) ?? this.all().at(0))?.id);
  protected readonly chosen = computed(() => this.all().find((it) => it.id === this.sessionId()));
  protected readonly details = rxResource({
    params: () => (this.chosen() ? { teacher: this.teacherId(), session: this.chosen()!.id } : undefined),
    stream: ({ params }) => this.api.session(params.teacher, params.session, this.atMyCenter()),
  });

  protected readonly maySeeStudents = computed(() => this.auth.can(this.atMyCenter() ? 'MY_STUDENTS_READ' : 'MEMBERSHIP_READ'));
  protected readonly shown = signal<TeachingGroup | null>(null);
  protected readonly students = rxResource({
    params: () => (this.shown() && this.maySeeStudents() ? { teacher: this.teacherId(), group: this.shown()!.id } : undefined),
    stream: ({ params }) => this.api.group(params.teacher, params.group, this.atMyCenter()),
  });

  protected open(group: TeachingGroup): void {
    this.shown.set(group);
    this.dialog().nativeElement.showModal();
  }
}

/** An open session may also be one that has not started. */
function isCurrent(session: TeachingSession): boolean {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
  return session.status === 'OPEN' && session.startDate <= today;
}
