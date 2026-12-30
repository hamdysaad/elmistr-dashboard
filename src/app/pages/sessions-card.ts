import { Component, ElementRef, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { TeachingSession } from '../core/models';
import { Pager } from '../core/pager';
import { TextKeyPipe } from '../core/text-key.pipe';

/** The lessons a teacher started, and who came to each for those who may see them. Only the teacher changes them, in the app. */
@Component({
  selector: 'app-sessions-card',
  imports: [LoadState, Pager, RouterLink, TextKeyPipe],
  template: `
    <section class="card">
      <h2 class="h5 p-4 pb-3 mb-0">{{ i18n.t('sessions') }}</h2>
      @if (sessions.hasValue()) {
        @let result = sessions.value();
        @if (result.items.length === 0) { <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t('noSessions') }}</p> }
        @else {
          <div class="table-responsive border-top">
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
                    <td class="fw-medium"><bdi>{{ it.group.name }}</bdi></td>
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
          <app-pager [page]="page()" [totalPages]="result.totalPages" (go)="page.set($event)" />
        }
      } @else { <app-load-state [error]="sessions.error()" (retry)="sessions.reload()" /> }
    </section>
    <dialog #dialog aria-labelledby="session-title" (close)="shown.set(null)">
      <div class="p-4">
        @if (shown(); as session) {
          <h2 id="session-title" class="h5 mb-3"><bdi>{{ session.group.name }}</bdi></h2>
          <dl class="details" style="grid-template-columns: 1fr 1fr">
            <div><dt>{{ i18n.t('sessionTime') }}</dt><dd>{{ i18n.day(session.date) }}<div class="small text-secondary">{{ i18n.time(session.startTime) }} · {{ session.minutes }} {{ i18n.t('minutes') }}</div></dd></div>
            <div>
              <dt>{{ i18n.t('where') }}</dt>
              <dd>{{ i18n.t('place.' + session.place | textKey) }}@if (session.center; as center) { <div class="small text-secondary"><bdi>{{ center.name }}</bdi></div> }</dd>
            </div>
            <div><dt>{{ i18n.t('started') }}</dt><dd>{{ i18n.dateTime(session.startedAt) }}</dd></div>
            <div><dt>{{ i18n.t('ended') }}</dt><dd>{{ session.endedAt ? i18n.dateTime(session.endedAt) : i18n.t('session.RUNNING') }}</dd></div>
            @if (session.quizTitle) {
              <div><dt>{{ i18n.t('quiz') }}</dt><dd><bdi>{{ session.quizTitle }}</bdi>@if (session.quizAverage !== null) { <div class="small text-secondary">{{ i18n.t('quizAverage') }} {{ session.quizAverage }} {{ i18n.t('outOfTen') }}</div> }</dd></div>
            }
            <div><dt>{{ i18n.t('report') }}</dt><dd>{{ session.reportSentAt ? i18n.dateTime(session.reportSentAt) : i18n.t('reportNotSent') }}</dd></div>
            @if (session.topic) { <div><dt>{{ i18n.t('topic') }}</dt><dd><bdi>{{ session.topic }}</bdi></dd></div> }
            @if (session.homework) {
              <div><dt>{{ i18n.t('homework') }}</dt><dd><bdi>{{ session.homework }}</bdi>@if (session.homeworkDue) { <div class="small text-secondary">{{ i18n.t('homeworkDue') }} {{ i18n.day(session.homeworkDue) }}</div> }</dd></div>
            }
          </dl>
          <h3 class="h6 mt-4 mb-1">{{ i18n.t('attendance') }}</h3>
          <p class="small text-secondary mb-2">{{ i18n.t('studentsNow') }}</p>
          @if (details.hasValue()) {
            <ul class="list-unstyled mb-0">
              @for (student of details.value().students; track student.kind + student.id) {
                <li class="d-flex justify-content-between align-items-start gap-3 py-2 border-top">
                  <div>
                    @if (atMyCenter() || student.kind === 'USER' || auth.can('CHILD_READ')) {
                      <a class="row-link fw-medium" [routerLink]="atMyCenter() ? ['/my-students', student.kind, student.id] : [student.kind === 'CHILD' ? '/children' : '/users', student.id]" (click)="dialog.close()"><bdi>{{ student.fullName }}</bdi></a>
                    } @else { <bdi class="fw-medium">{{ student.fullName }}</bdi> }
                    <div class="small text-secondary">
                      {{ i18n.t('pays.' + student.paysFor | textKey) }}@if (student.pricePerSession !== null) {&ngsp;· {{ student.pricePerSession }} {{ i18n.t('perSession') }} }
                    </div>
                    @if (student.mark !== null || student.behavior) {
                      <div class="small text-secondary">
                        @if (student.mark !== null) { {{ i18n.t('quiz') }} {{ student.mark }} {{ i18n.t('outOfTen') }} }
                        @if (student.mark !== null && student.behavior) { · }
                        @if (student.behavior) { {{ i18n.t('behavior') }}: {{ i18n.t('behavior.' + student.behavior | textKey) }} }
                      </div>
                    }
                    @if (student.note) { <div class="small"><bdi>{{ student.note }}</bdi></div> }
                    @if (student.parentNote) { <div class="small">{{ i18n.t('noteToParent') }}: <bdi>{{ student.parentNote }}</bdi></div> }
                  </div>
                  <span class="role-tag">{{ student.attendance ? i18n.t('attendance.' + student.attendance | textKey) : i18n.t('notTaken') }}</span>
                </li>
              } @empty { <li class="text-secondary">{{ i18n.t('noStudents') }}</li> }
            </ul>
          } @else { <app-load-state [error]="details.error()" (retry)="details.reload()" /> }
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
  readonly teacherId = input.required<string>();
  /** For a center account, which sees only the groups that meet there. */
  readonly atMyCenter = input(false);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly maySeeStudents = computed(() => this.auth.can(this.atMyCenter() ? 'MY_STUDENTS_READ' : 'MEMBERSHIP_READ'));
  protected readonly page = linkedSignal({ source: this.teacherId, computation: () => 0 });
  protected readonly sessions = rxResource({
    params: () => ({ teacher: this.teacherId(), page: this.page() }),
    stream: ({ params }) => this.api.sessions(params.teacher, params.page, this.atMyCenter()),
  });
  protected readonly shown = signal<TeachingSession | null>(null);
  protected readonly details = rxResource({
    params: () => (this.shown() ? { teacher: this.teacherId(), session: this.shown()!.id } : undefined),
    stream: ({ params }) => this.api.session(params.teacher, params.session, this.atMyCenter()),
  });

  protected open(session: TeachingSession): void {
    this.shown.set(session);
    this.dialog().nativeElement.showModal();
  }
}
