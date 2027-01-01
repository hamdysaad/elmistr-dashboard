import { Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { SessionDetails, TeachingSession } from '../core/models';
import { TextKeyPipe } from '../core/text-key.pipe';

/** One lesson, with who came and what the teacher noted. */
@Component({
  selector: 'app-session-dialog',
  imports: [LoadState, RouterLink, TextKeyPipe],
  template: `
    <dialog #dialog aria-labelledby="session-title" (close)="close()">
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
                    @if (atMyCenter() || auth.can(student.kind === 'USER' ? 'USER_READ' : 'CHILD_READ')) {
                      <a class="row-link fw-medium" [routerLink]="atMyCenter() ? ['/my-students', student.kind, student.id] : [student.kind === 'CHILD' ? '/children' : '/users', student.id]" (click)="dialog.close()"><bdi>{{ student.fullName }}</bdi></a>
                    } @else { <bdi class="fw-medium">{{ student.fullName }}</bdi> }
                    <div class="small text-secondary">
                      {{ i18n.t('pays.' + student.paysFor | textKey) }}@if (student.pricePerSession !== null) {&ngsp;· {{ student.pricePerSession }} {{ i18n.t('perSession') }} }
                    </div>
                    @if (student.mark !== null || student.behavior || student.behaviorNote) {
                      <div class="small text-secondary">
                        @if (student.mark !== null) { {{ i18n.t('quiz') }} {{ student.mark }} {{ i18n.t('outOfTen') }} }
                        @if (student.mark !== null && (student.behavior || student.behaviorNote)) { · }
                        @if (student.behavior || student.behaviorNote) {
                          {{ i18n.t('behavior') }}:&ngsp;@if (student.behavior) {{{ i18n.t('behavior.' + student.behavior | textKey) }}}@if (student.behavior && student.behaviorNote) {{{ comma() }}&ngsp;}@if (student.behaviorNote) {<bdi>{{ student.behaviorNote }}</bdi>}
                        }
                      </div>
                    }
                    @if (student.homeworkStatus || student.homeworkNote) {
                      <div class="small text-secondary">
                        {{ i18n.t('homework') }}:&ngsp;@if (student.homeworkStatus) {{{ i18n.t('homework.' + student.homeworkStatus | textKey) }}}@if (student.homeworkStatus && student.homeworkNote) {{{ comma() }}&ngsp;}@if (student.homeworkNote) {<bdi>{{ student.homeworkNote }}</bdi>}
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
export class SessionDialog {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  /** For a center account, where the students have other pages. */
  readonly atMyCenter = input(false);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly shown = signal<TeachingSession | null>(null);
  private readonly source = signal<Observable<SessionDetails> | undefined>(undefined);
  protected readonly details = rxResource({ params: () => this.source(), stream: ({ params }) => params });

  protected comma(): string {
    return this.i18n.language() === 'ar' ? '،' : ',';
  }

  /** [details] is loaded each time it opens. */
  open(session: TeachingSession, details: Observable<SessionDetails>): void {
    this.shown.set(session);
    this.source.set(details);
    this.dialog().nativeElement.showModal();
  }

  protected close(): void {
    this.shown.set(null);
    this.source.set(undefined);
  }
}
