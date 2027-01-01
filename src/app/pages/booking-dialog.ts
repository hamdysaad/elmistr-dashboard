import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable, firstValueFrom, map } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { Booking, BookingDetails, BOOKING_STATUSES, DECLINE_REASONS, Payment } from '../core/models';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';

/** What a parent booked, with every payment and refund. Only its teacher can answer it and mark the payments. */
@Component({
  selector: 'app-booking-dialog',
  imports: [FormsModule, LoadState, RouterLink, TextKeyPipe],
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
            <div><dt>{{ i18n.t('parent') }}</dt><dd>@if (mine()) { <bdi>{{ booking.parent.fullName || i18n.t('noName') }}</bdi> } @else { <a [routerLink]="['/users', booking.parent.id]" (click)="dialog.close()"><bdi>{{ booking.parent.fullName || i18n.t('noName') }}</bdi></a> }</dd></div>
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
                <div class="d-flex flex-column align-items-end gap-2">
                  <span class="status" [attr.data-status]="it.status">{{ i18n.t('payment.' + it.status | textKey) }}</span>
                  @if (mayMark(it)) { <button type="button" class="btn btn-sm btn-outline-secondary" [disabled]="busy()" [attr.aria-label]="i18n.t('markPaid') + ': ' + i18n.number(it.amount)" (click)="mark(it, true)">{{ i18n.t('markPaid') }}</button> }
                  @else if (mayUndo(booking, it)) { <button type="button" class="btn btn-sm btn-quiet" [disabled]="busy()" [attr.aria-label]="i18n.t('undoPaid') + ': ' + i18n.number(it.amount)" (click)="mark(it, false)">{{ i18n.t('undoPaid') }}</button> }
                </div>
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
          @if (asking() === 'accept') {
            <div #form class="mt-4 pt-3 border-top vstack gap-2">
              <h3 class="h6 mb-0">{{ i18n.t('acceptQuestion') }}</h3>
              <p class="text-secondary mb-0">{{ i18n.t('acceptExplain') }}</p>
              @if (!booking.group) {
                @if (groups.hasValue()) {
                  @if (groups.value().length) {
                    <div>
                      <label class="form-label" for="booking-group">{{ i18n.t('group') }}</label>
                      <select id="booking-group" class="form-select" [ngModel]="groupId()" (ngModelChange)="groupId.set($event)">
                        @for (group of groups.value(); track group.id) { <option [value]="group.id">{{ group.name }} ({{ group.studentCount }} {{ i18n.t('of') }} {{ group.seats }})</option> }
                      </select>
                    </div>
                  } @else { <div class="alert alert-warning mb-0">{{ i18n.t('groupForTimesNeeded') }}</div> }
                } @else { <app-load-state [error]="groups.error()" (retry)="groups.reload()" /> }
              }
            </div>
          }
          @if (asking() === 'decline') {
            <div #form class="mt-4 pt-3 border-top vstack gap-3">
              <h3 class="h6 mb-0">{{ i18n.t('declineQuestion') }}</h3>
              <div>
                <label class="form-label" for="decline-reason">{{ i18n.t('reason') }}</label>
                <select id="decline-reason" class="form-select" [ngModel]="reason()" (ngModelChange)="reason.set($event)">
                  @for (option of reasons; track option) { <option [value]="option">{{ i18n.t('decline.' + option | textKey) }}</option> }
                </select>
              </div>
              <div>
                <label class="form-label" for="decline-message">{{ i18n.t('messageToParent') }}</label>
                <textarea id="decline-message" class="form-control" rows="2" maxlength="500" dir="auto" [ngModel]="message()" (ngModelChange)="message.set($event)"></textarea>
              </div>
            </div>
          }
          @if (error()) { <div class="alert alert-danger mt-3 mb-0" role="alert">{{ error() }}</div> }
        } @else { <app-load-state [error]="loaded.error()" (retry)="loaded.reload()" /> }
      </div>
      <div class="dialog-footer">
        @if (asking(); as answer) {
          <button class="btn btn-outline-secondary" (click)="ask(null)">{{ i18n.t('cancel') }}</button>
          @if (answer === 'accept') { <button class="btn btn-primary" [disabled]="busy() || !mayAccept()" (click)="accept()">{{ i18n.t('acceptBooking') }}</button> }
          @else { <button class="btn btn-danger" [disabled]="busy()" (click)="decline()">{{ i18n.t('declineBooking') }}</button> }
        } @else {
          <button class="btn btn-outline-secondary" (click)="dialog.close()">{{ i18n.t('close') }}</button>
          @if (mayAnswer()) {
            <button class="btn btn-outline-secondary" (click)="ask('decline')">{{ i18n.t('declineBooking') }}</button>
            <button class="btn btn-primary" (click)="ask('accept')">{{ i18n.t('acceptBooking') }}</button>
          }
        }
      </div>
    </dialog>
  `,
})
export class BookingDialog {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly form = viewChild<ElementRef<HTMLElement>>('form');
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  /** For the teacher whose booking it is. */
  readonly mine = input(false);
  readonly changed = output();
  protected readonly id = signal<string | null>(null);
  protected readonly loaded = rxResource({ params: () => this.id() ?? undefined, stream: ({ params }) => this.api.booking(params, this.mine()) });

  private readonly answering = signal<'accept' | 'decline' | null>(null);
  protected readonly reasons = DECLINE_REASONS;
  protected readonly reason = signal<string>('FULL');
  protected readonly message = signal('');
  protected readonly groupId = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  private readonly mayChange = computed(() => this.mine() && this.auth.can('MY_EARNINGS_UPDATE'));
  private readonly booking = computed(() => (this.loaded.hasValue() ? this.loaded.value().booking : undefined));
  protected readonly mayAnswer = computed(() => this.mayChange() && this.booking()?.status === 'WAITING');
  /** What the teacher is about to answer, while it can still be answered. */
  protected readonly asking = computed(() => (this.mayAnswer() ? this.answering() : null));
  protected readonly mayAccept = computed(() => !!(this.booking()?.group || this.groupId()));

  /** For a parent who asked for free times: the groups that have exactly these. The teacher makes one in the app. */
  protected readonly groups = rxResource({
    params: () => (this.asking() === 'accept' && this.booking() && !this.booking()!.group ? this.booking()! : undefined),
    stream: ({ params: { slots, place, student } }) =>
      this.api.allGroups({ search: '', seasonId: '', grade: student.grade ?? '', status: 'OPEN', sort: 'name', page: 0, size: 100 }, 'MINE').pipe(
        map(({ items }) => {
          const asked = slots.map((it) => it.id).sort().join();
          const found = items.map((it) => it.group).filter((it) => it.place === place && it.slots.map((slot) => slot.id).sort().join() === asked);
          this.groupId.set(found[0]?.id ?? null);
          return found;
        }),
      ),
  });

  constructor() {
    // It is below everything else, which can be out of sight on a phone.
    effect(() => this.form()?.nativeElement.scrollIntoView?.({ block: 'start' }));
  }

  protected ask(answer: 'accept' | 'decline' | null): void {
    this.answering.set(answer);
    this.groupId.set(null);
    this.error.set('');
  }

  protected mayMark({ status }: Payment): boolean {
    return this.mayChange() && (status === 'DUE' || status === 'LATE');
  }

  /** What came online cannot be undone, and after the student has left the refund counts on it. */
  protected mayUndo({ status }: Booking, payment: Payment): boolean {
    const runs: (typeof BOOKING_STATUSES)[number][] = ['ACCEPTED', 'CONFIRMED', 'FINISHED'];
    return this.mayChange() && payment.status === 'PAID' && payment.method === 'CASH' && runs.includes(status);
  }

  protected accept(): Promise<void> {
    return this.save(this.api.acceptBooking(this.id()!, this.booking()!.group ? null : this.groupId()));
  }

  protected decline(): Promise<void> {
    return this.save(this.api.declineBooking(this.id()!, { reason: this.reason(), message: this.message() }));
  }

  protected mark(payment: Payment, paid: boolean): Promise<void> {
    return this.save(this.api.markPaid(payment.id, paid));
  }

  private async save(request: Observable<BookingDetails>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    const id = this.id();
    try {
      const details = await firstValueFrom(request);
      this.toast.show(this.i18n.t('saved'));
      this.changed.emit();
      if (this.id() !== id) return; // Another one was opened meanwhile.
      this.ask(null);
      this.loaded.set(details);
    } catch (error) {
      this.error.set(this.errors.read(error).message);
      // It is not as shown any more, for example because the parent cancelled it.
      if (error instanceof HttpErrorResponse && error.status === 409 && this.id() === id) {
        this.loaded.reload();
        this.changed.emit();
      }
    } finally {
      this.busy.set(false);
    }
  }

  open(id: string): void {
    this.ask(null);
    this.reason.set('FULL');
    this.message.set('');
    this.id.set(id);
    this.dialog().nativeElement.showModal();
  }
}
