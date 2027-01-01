import { Component, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { Student } from '../core/models';
import { Pager } from '../core/pager';
import { TextKeyPipe } from '../core/text-key.pipe';

/** The sessions of a student with all their teachers, the latest first, and how many they came to. */
@Component({
  selector: 'app-attendance-card',
  imports: [LoadState, Pager, RouterLink, TextKeyPipe],
  template: `
    <section class="card">
      @if (history.hasValue()) {
        @let result = history.value();
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 p-4 pb-3">
          <h2 class="h5 mb-0">{{ i18n.t('attendance') }}</h2>
          @if (result.sessions.totalItems > 0) {
            <div class="d-flex flex-wrap gap-2">
              <span class="role-tag">{{ i18n.t('attendance.PRESENT') }}: {{ result.presentCount }}</span>
              <span class="role-tag">{{ i18n.t('attendance.LATE') }}: {{ result.lateCount }}</span>
              <span class="role-tag">{{ i18n.t('attendance.ABSENT') }}: {{ result.absentCount }}</span>
              @if (result.quizAverage !== null) { <span class="role-tag">{{ i18n.t('quizAverage') }}: {{ result.quizAverage }} {{ i18n.t('outOfTen') }}</span> }
            </div>
          }
        </div>
        @if (result.sessions.items.length === 0) { <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t('noSessionsOfStudent') }}</p> }
        @else {
          <div class="table-responsive border-top">
            <table class="table table-stack align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">{{ i18n.t('group') }}</th>
                  <th scope="col">{{ i18n.t('sessionTime') }}</th>
                  <th scope="col">{{ i18n.t('attendance') }}</th>
                  <th scope="col">{{ i18n.t('quiz') }}</th>
                  <th scope="col">{{ i18n.t('behavior') }}</th>
                  <th scope="col">{{ i18n.t('homework') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (it of result.sessions.items; track it.id) {
                  <tr>
                    <td>
                      <bdi class="fw-medium">{{ it.group.name }}</bdi>
                      <div class="small"><a [routerLink]="[atMyCenter() ? '/my-teachers' : '/users', it.teacher.id]"><bdi>{{ it.teacher.fullName }}</bdi></a></div>
                    </td>
                    <td [attr.data-label]="i18n.t('sessionTime')">{{ i18n.day(it.date) }}<div class="small text-secondary">{{ i18n.time(it.startTime) }}</div></td>
                    <td [attr.data-label]="i18n.t('attendance')">
                      <span class="role-tag">{{ it.attendance ? i18n.t('attendance.' + it.attendance | textKey) : i18n.t('notTaken') }}</span>
                      @if (it.note) { <div class="small text-secondary"><bdi>{{ it.note }}</bdi></div> }
                      @if (it.parentNote) { <div class="small text-secondary">{{ i18n.t('noteToParent') }}: <bdi>{{ it.parentNote }}</bdi></div> }
                    </td>
                    <td class="text-nowrap" [attr.data-label]="i18n.t('quiz')">{{ it.mark === null ? '–' : it.mark + ' ' + i18n.t('outOfTen') }}</td>
                    <td [attr.data-label]="i18n.t('behavior')">{{ it.behavior ? i18n.t('behavior.' + it.behavior | textKey) : '–' }}@if (it.behaviorNote) { <div class="small text-secondary"><bdi>{{ it.behaviorNote }}</bdi></div> }</td>
                    <td [attr.data-label]="i18n.t('homework')">{{ it.homeworkStatus ? i18n.t('homework.' + it.homeworkStatus | textKey) : '–' }}@if (it.homeworkNote) { <div class="small text-secondary"><bdi>{{ it.homeworkNote }}</bdi></div> }</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="page()" [totalPages]="result.sessions.totalPages" (go)="page.set($event)" />
        }
      } @else {
        <h2 class="h5 p-4 pb-3 mb-0">{{ i18n.t('attendance') }}</h2>
        <app-load-state [error]="history.error()" (retry)="history.reload()" />
      }
    </section>
  `,
})
export class AttendanceCard {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly kind = input.required<Student['kind']>();
  readonly id = input.required<string>();
  /** For a center account, which sees only the groups that meet there. */
  readonly atMyCenter = input(false);

  protected readonly page = linkedSignal({ source: this.id, computation: () => 0 });
  protected readonly history = rxResource({
    params: () => ({ kind: this.kind(), id: this.id(), page: this.page(), atMyCenter: this.atMyCenter() }),
    stream: ({ params }) => this.api.attendance(params.kind, params.id, params.page, params.atMyCenter),
  });
}
