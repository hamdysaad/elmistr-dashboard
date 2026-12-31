import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { TextKeyPipe } from '../core/text-key.pipe';
import { BookingDialog } from './booking-dialog';

/** What a teacher receives, or what a parent pays, with the latest bookings. */
@Component({
  selector: 'app-money-card',
  imports: [BookingDialog, LoadState, RouterLink, TextKeyPipe],
  template: `
    <section class="card">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 p-4 pb-3">
        <h2 class="h5 mb-0">{{ i18n.t('bookingsAndPayments') }}</h2>
        <div class="d-flex gap-2">
          <a class="btn btn-sm btn-outline-secondary" routerLink="/bookings" [queryParams]="link()">{{ i18n.t('bookings') }}</a>
          <a class="btn btn-sm btn-outline-secondary" routerLink="/payments" [queryParams]="link()">{{ i18n.t('payments') }}</a>
        </div>
      </div>
      @if (totals.hasValue()) {
        @let money = totals.value();
        <dl class="details px-4 pb-4">
          <div><dt>{{ i18n.t(of() === 'teacher' ? 'received' : 'paidAmount') }}</dt><dd>{{ i18n.number(money.received) }} {{ i18n.t('egp') }}</dd></div>
          <div><dt>{{ i18n.t('notPaidYet') }}</dt><dd>{{ i18n.number(money.notPaid) }} {{ i18n.t('egp') }}</dd></div>
          <div><dt>{{ i18n.t('upcoming') }}</dt><dd>{{ i18n.number(money.upcoming) }} {{ i18n.t('egp') }}</dd></div>
          <div><dt>{{ i18n.t('toRefund') }}</dt><dd>{{ i18n.number(money.toRefund) }} {{ i18n.t('egp') }}</dd></div>
          <div><dt>{{ i18n.t('refunded') }}</dt><dd>{{ i18n.number(money.refunded) }} {{ i18n.t('egp') }}</dd></div>
        </dl>
      } @else { <app-load-state [error]="totals.error()" (retry)="totals.reload()" /> }
      @if (bookings.hasValue() && bookings.value().items.length) {
        <div class="table-responsive border-top">
          <table class="table table-stack align-middle mb-0">
            <caption class="caption-top px-4">{{ i18n.t('latestBookings') }}</caption>
            <thead><tr><th scope="col">{{ i18n.t('student') }}</th><th scope="col">{{ i18n.t(of() === 'teacher' ? 'parent' : 'role.TEACHER') }}</th><th scope="col">{{ i18n.t('total') }}</th><th scope="col">{{ i18n.t('paidAmount') }}</th><th scope="col">{{ i18n.t('status') }}</th></tr></thead>
            <tbody>
              @for (it of bookings.value().items; track it.id) {
                @let other = of() === 'teacher' ? it.parent : it.teacher;
                <tr>
                  <td><button class="btn btn-link p-0 fw-medium text-start" (click)="dialog.open(it.id)"><bdi>{{ it.student.fullName }}</bdi></button><div class="small text-secondary">{{ i18n.date(it.createdAt) }}</div></td>
                  <td [attr.data-label]="i18n.t(of() === 'teacher' ? 'parent' : 'role.TEACHER')"><a [routerLink]="['/users', other.id]"><bdi>{{ other.fullName }}</bdi></a></td>
                  <td [attr.data-label]="i18n.t('total')">{{ i18n.number(it.total) }} {{ i18n.t('egp') }}</td>
                  <td [attr.data-label]="i18n.t('paidAmount')">{{ i18n.number(it.paid) }} {{ i18n.t('egp') }}@if (it.late) { <div class="small text-danger">{{ i18n.t('payment.LATE') }}</div> }</td>
                  <td [attr.data-label]="i18n.t('status')"><span class="status" [attr.data-status]="it.status">{{ i18n.t('booking.' + it.status | textKey) }}</span></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
    <app-booking-dialog #dialog />
  `,
})
export class MoneyCard {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly of = input.required<'teacher' | 'parent'>();
  readonly id = input.required<string>();
  protected readonly link = computed(() => ({ [this.of()]: this.id() }));
  private readonly who = computed(() => (this.of() === 'teacher' ? { teacherId: this.id() } : { userId: this.id() }));
  protected readonly totals = rxResource({ params: () => this.who(), stream: ({ params }) => this.api.money(params) });
  protected readonly bookings = rxResource({ params: () => this.who(), stream: ({ params }) => this.api.bookings({ ...params, size: 5 }) });
}
