import { Component, computed, inject, input, linkedSignal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { TeachingSession } from '../core/models';
import { Pager } from '../core/pager';
import { TextKeyPipe } from '../core/text-key.pipe';
import { SessionDialog } from './session-dialog';

/** The lessons a teacher started, and who came to each for those who may see them. Only the teacher changes them, in the app. */
@Component({
  selector: 'app-sessions-card',
  imports: [LoadState, Pager, SessionDialog, TextKeyPipe],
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
  protected readonly page = linkedSignal({ source: this.teacherId, computation: () => 0 });
  protected readonly sessions = rxResource({
    params: () => ({ teacher: this.teacherId(), page: this.page() }),
    stream: ({ params }) => this.api.sessions(params.teacher, params.page, this.atMyCenter()),
  });

  protected open(session: TeachingSession): void {
    this.dialog().open(session, this.api.session(this.teacherId(), session.id, this.atMyCenter()));
  }
}
