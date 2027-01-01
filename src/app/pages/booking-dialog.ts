import { Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { TextKeyPipe } from '../core/text-key.pipe';

/** What a parent booked, with every payment and refund. Only the teacher marks them. */
@Component({
  selector: 'app-booking-dialog',
  imports: [LoadState, RouterLink, TextKeyPipe],
  template: `
    <dialog #dialog aria-labelledby="booking-title" (close)="id.set(null)">
      <div class="p-4">
        <h2 id="booking-title" class="h5 mb-3">{{ i18n.t('booking') }}</h2>
        @if (loaded.hasValue()) {
          @let booking = loaded.value().booking;
          <dl class="details" style="grid-template-columns: 1fr 1fr">
            <div>
              <dt>{{ i18n.t('student') }}</dt>
              <dd>
                @if (!mine() && (booking.student.kind === 'USER' || auth.can('CHILD_READ'))) {
                  <a [routerLink]="[booking.student.kind === 'CHILD' ? '/children' : '/users', booking.student.id]" (click)="dialog.close()"><bdi>{{ booking.student.fullName }}</bdi></a>
                } @else { <bdi>{{ booking.student.fullName }}</bdi> }
              </dd>
            </div>
            <div><dt>{{ i18n.t('status') }}</dt><dd><span class="status" [attr.data-status]="booking.status">{{ i18n.t('booking.' + booking.status | textKey) }}</span></dd></div>
            @if (!mine()) { <div><dt>{{ i18n.t('role.TEACHER') }}</dt><dd><a [routerLink]="['/users', booking.teacher.id]" (click)="dialog.close()"><bdi>{{ booking.teacher.fullName }}</bdi></a></dd></div> }
            <div><dt>{{ i18n.t('parent') }}</dt><dd>@if (mine()) { <bdi>{{ booking.parent.fullName }}</bdi> } @else { <a [routerLink]="['/users', booking.parent.id]" (click)="dialog.close()"><bdi>{{ booking.parent.fullName }}</bdi></a> }</dd></div>
            <div><dt>{{ i18n.t('group') }}</dt><dd>@if (booking.group; as group) { <bdi>{{ group.name }}</bdi> } @else { {{ i18n.t('groupNotChosen') }} }<div class="small text-secondary">{{ i18n.t('place.' + booking.place | textKey) }}</div></dd></div>
            <div><dt>{{ i18n.t('slots') }}</dt><dd>@for (slot of booking.slots; track slot.id) { <div class="small">{{ i18n.slot(slot) }}</div> } @empty { – }</dd></div>
            <div>
              <dt>{{ i18n.t('sessions') }}</dt>
              <dd>{{ booking.sessions }} × {{ i18n.number(booking.price) }} = {{ i18n.number(booking.total) }} {{ i18n.t('egp') }}<div class="small text-secondary">{{ i18n.t('length.' + booking.length | textKey) }}</div></dd>
            </div>
            <div><dt>{{ i18n.t('dates') }}</dt><dd>@if (booking.firstDate && booking.lastDate) { {{ i18n.day(booking.firstDate) }} – {{ i18n.day(booking.lastDate) }} } @else { – }</dd></div>
            <div><dt>{{ i18n.t('askedOn') }}</dt><dd>{{ i18n.dateTime(booking.createdAt) }}</dd></div>
            @if (booking.status === 'WAITING' || booking.status === 'OFFERED') { <div><dt>{{ i18n.t('answerUntil') }}</dt><dd>{{ i18n.dateTime(booking.answerBy) }}</dd></div> }
            <div><dt>{{ i18n.t('paysWith') }}</dt><dd>{{ i18n.t('method.' + booking.payWith | textKey) }}@if (booking.payBy) { <div class="small text-secondary">{{ i18n.t('payUntil') }} {{ i18n.dateTime(booking.payBy) }}</div> }</dd></div>
            @if (booking.note) { <div><dt>{{ i18n.t('noteOfParent') }}</dt><dd><bdi>{{ booking.note }}</bdi></dd></div> }
            @if (booking.declineReason) { <div><dt>{{ i18n.t('reason') }}</dt><dd>{{ i18n.t('decline.' + booking.declineReason | textKey) }}@if (booking.message) { <div class="small text-secondary"><bdi>{{ booking.message }}</bdi></div> }</dd></div> }
          </dl>
          <h3 class="h6 mt-4 mb-2">{{ i18n.t('payments') }}</h3>
          <ul class="list-unstyled mb-0">
            @for (it of loaded.value().payments; track it.id) {
              <li class="d-flex justify-content-between align-items-start gap-3 py-2 border-top">
                <div>
                  <div class="fw-medium">{{ i18n.number(it.amount) }} {{ i18n.t('egp') }}</div>
                  <div class="small text-secondary">{{ i18n.t('sessions') }}: {{ it.sessions }}@if (it.missed) { − {{ it.missed }} {{ i18n.t('missedBefore') }} } · {{ i18n.t('due') }} {{ i18n.day(it.dueDate) }}</div>
                  @if (it.paidAt) { <div class="small text-secondary">{{ i18n.t('method.' + it.method | textKey) }} · {{ i18n.dateTime(it.paidAt) }}@if (it.markedBy; as by) { · {{ i18n.t('markedBy') }} <bdi>{{ by.fullName }}</bdi> }@if (it.online; as online) { · {{ i18n.t('method.' + online.way | textKey) }}@if (online.cardEnding) {&ngsp;<bdi>{{ online.cardEnding }}</bdi> }@if (online.receiptNumber) { · {{ i18n.t('receipt') }} <bdi>{{ online.receiptNumber }}</bdi> } }</div> }
                </div>
                <span class="status" [attr.data-status]="it.status">{{ i18n.t('payment.' + it.status | textKey) }}</span>
              </li>
            } @empty { <li class="text-secondary">{{ i18n.t('noPaymentsYet') }}</li> }
          </ul>
          @if (loaded.value().unusedSessions) { <p class="mt-3 mb-0">{{ i18n.t('unusedSessions') }}: {{ loaded.value().unusedSessions }}</p> }
          @if (loaded.value().refunds.length) {
            <h3 class="h6 mt-4 mb-2">{{ i18n.t('refunds') }}</h3>
            <ul class="list-unstyled mb-0">
              @for (it of loaded.value().refunds; track it.id) {
                <li class="d-flex justify-content-between align-items-start gap-3 py-2 border-top">
                  <div>
                    <div class="fw-medium">{{ i18n.number(it.amount) }} {{ i18n.t('egp') }}</div>
                    <div class="small text-secondary">{{ i18n.t('sessions') }}: {{ it.sessions }}@if (it.refundedAt && it.method) { · {{ i18n.t('method.' + it.method | textKey) }} · {{ i18n.dateTime(it.refundedAt) }} }</div>
                  </div>
                  <span class="status" [attr.data-status]="it.status">{{ i18n.t('refund.' + it.status | textKey) }}</span>
                </li>
              }
            </ul>
          }
        } @else { <app-load-state [error]="loaded.error()" (retry)="loaded.reload()" /> }
      </div>
      <div class="dialog-footer"><button class="btn btn-outline-secondary" (click)="dialog.close()">{{ i18n.t('close') }}</button></div>
    </dialog>
  `,
})
export class BookingDialog {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  /** For the teacher whose booking it is. */
  readonly mine = input(false);
  protected readonly id = signal<string | null>(null);
  protected readonly loaded = rxResource({ params: () => this.id() ?? undefined, stream: ({ params }) => this.api.booking(params, this.mine()) });

  open(id: string): void {
    this.id.set(id);
    this.dialog().nativeElement.showModal();
  }
}
