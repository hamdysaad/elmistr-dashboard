import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { PAYMENT_STATUSES, Page, Payment, REFUND_STATUSES, Refund } from '../core/models';
import { Pager } from '../core/pager';
import { TextKeyPipe } from '../core/text-key.pipe';
import { BookingDialog } from './booking-dialog';

/** What parents pay all teachers, and what teachers give back. */
@Component({
  selector: 'app-payments',
  imports: [BookingDialog, LoadState, Pager, RouterLink, TextKeyPipe],
  template: `
    <header class="mb-4">
      <h1 class="h3 mb-1">{{ i18n.t('payments') }}</h1>
      <p class="text-secondary mb-0">{{ i18n.t('paymentsHint') }}</p>
    </header>
    @if (totals.hasValue()) {
      @let money = totals.value();
      <div class="totals mb-4">
        <div class="card p-3"><div class="small text-secondary">{{ i18n.t('received') }}</div><div class="h5 mb-0">{{ i18n.number(money.received) }} {{ i18n.t('egp') }}</div></div>
        <div class="card p-3"><div class="small text-secondary">{{ i18n.t('notPaidYet') }}</div><div class="h5 mb-0">{{ i18n.number(money.notPaid) }} {{ i18n.t('egp') }}</div></div>
        <div class="card p-3"><div class="small text-secondary">{{ i18n.t('upcoming') }}</div><div class="h5 mb-0">{{ i18n.number(money.upcoming) }} {{ i18n.t('egp') }}</div></div>
        <div class="card p-3"><div class="small text-secondary">{{ i18n.t('toRefund') }}</div><div class="h5 mb-0">{{ i18n.number(money.toRefund) }} {{ i18n.t('egp') }}</div></div>
        <div class="card p-3"><div class="small text-secondary">{{ i18n.t('refunded') }}</div><div class="h5 mb-0">{{ i18n.number(money.refunded) }} {{ i18n.t('egp') }}</div></div>
      </div>
    }
    <div class="card">
      <div class="d-flex flex-wrap gap-3 p-3 border-bottom">
        <div class="status-tabs" role="group" [attr.aria-label]="i18n.t('payments')">
          <button [class.active]="!refunds()" [attr.aria-pressed]="!refunds()" (click)="filter({ view: null, status: null })">{{ i18n.t('payments') }}</button>
          <button [class.active]="refunds()" [attr.aria-pressed]="refunds()" (click)="filter({ view: 'refunds', status: null, from: null, to: null })">{{ i18n.t('refunds') }}</button>
          <button routerLink="/online-payments" [queryParams]="{ teacher: teacher(), parent: parent() }">{{ i18n.t('onlinePayments') }}</button>
        </div>
        <select class="form-select role-filter" (change)="filter({ status: selected($event) })" [attr.aria-label]="i18n.t('status')">
          <option value="" [selected]="!status()">{{ i18n.t('allStatuses') }}</option>
          @for (option of statuses(); track option) { <option [value]="option" [selected]="option === status()">{{ i18n.t((refunds() ? 'refund.' : 'payment.') + option | textKey) }}</option> }
        </select>
        @if (!refunds()) {
          <label class="d-flex align-items-center gap-2 mb-0">{{ i18n.t('dueFrom') }} <input type="date" class="form-control w-auto" [value]="from() ?? ''" (change)="filter({ from: selected($event) })" /></label>
          <label class="d-flex align-items-center gap-2 mb-0">{{ i18n.t('until') }} <input type="date" class="form-control w-auto" [value]="to() ?? ''" (change)="filter({ to: selected($event) })" /></label>
        }
        <div class="search flex-grow-1">
          <i class="bi bi-search" aria-hidden="true"></i>
          <input type="search" class="form-control" [value]="q() ?? ''" (input)="searchLater($event)" [placeholder]="i18n.t('searchPeople')" [attr.aria-label]="i18n.t('searchPeople')" dir="auto" />
        </div>
      </div>
      @if (teacher() || parent()) {
        <div class="d-flex flex-wrap align-items-center gap-2 px-3 py-2 border-bottom">
          <span>{{ i18n.t(teacher() ? 'onlyOneTeacher' : 'onlyOneParent') }} <bdi class="fw-medium">{{ person.hasValue() ? person.value().fullName : '' }}</bdi></span>
          <button class="btn btn-sm btn-outline-secondary" (click)="filter({ teacher: null, parent: null })">{{ i18n.t('showAll') }}</button>
        </div>
      }
      @if (list.error()) {
        <app-load-state [error]="list.error()" (retry)="list.reload()" />
      } @else if (shown(); as result) {
        @if (result.totalItems === 0) {
          <div class="empty">
            <i class="bi bi-cash-coin" aria-hidden="true"></i>
            <h2 class="h5 mb-0">{{ i18n.t(filtered() ? 'noResults' : 'noPaymentsYet') }}</h2>
            @if (filtered()) { <button class="btn btn-outline-secondary" (click)="filter({ q: null, status: null, teacher: null, parent: null, from: null, to: null })">{{ i18n.t('clearFilters') }}</button> }
          </div>
        } @else {
          <div class="table-responsive" [class.refreshing]="list.isLoading()" [attr.aria-busy]="list.isLoading()">
            <table class="table table-stack stack-pairs align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">{{ i18n.t('student') }}</th>
                  <th scope="col">{{ i18n.t('role.TEACHER') }}</th>
                  <th scope="col">{{ i18n.t('parent') }}</th>
                  <th scope="col">{{ i18n.t('amount') }}</th>
                  <th scope="col">{{ i18n.t('dates') }}</th>
                  <th scope="col">{{ i18n.t('status') }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (it of result.items; track it.id) {
                  <tr>
                    <td><button class="btn btn-link p-0 fw-medium text-start" (click)="dialog.open(it.bookingId)"><bdi>{{ it.student.fullName }}</bdi></button>@if (payment(it)?.group; as group) { <div class="small text-secondary"><bdi>{{ group.name }}</bdi></div> }</td>
                    <td [attr.data-label]="i18n.t('role.TEACHER')"><a [routerLink]="['/users', it.teacher.id]"><bdi>{{ it.teacher.fullName }}</bdi></a></td>
                    <td [attr.data-label]="i18n.t('parent')"><a [routerLink]="['/users', it.parent.id]"><bdi>{{ it.parent.fullName }}</bdi></a></td>
                    <td class="text-nowrap" [attr.data-label]="i18n.t('amount')">{{ i18n.number(it.amount) }} {{ i18n.t('egp') }}<div class="small text-secondary">{{ i18n.t('sessions') }}: {{ it.sessions - (payment(it)?.missed ?? 0) }}</div></td>
                    <td [attr.data-label]="i18n.t('dates')">
                      @if (payment(it); as paid) {
                        {{ i18n.t('due') }} {{ i18n.day(paid.dueDate) }}
                        @if (paid.paidAt) { <div class="small text-secondary">{{ i18n.t('method.' + paid.method | textKey) }} · {{ i18n.date(paid.paidAt) }}@if (paid.markedBy; as by) { · {{ i18n.t('markedBy') }} <bdi>{{ by.fullName }}</bdi> }@if (paid.online; as online) { · {{ i18n.t('method.' + online.way | textKey) }} }</div> }
                      } @else if (refund(it); as back) {
                        {{ i18n.date(back.createdAt) }}
                        @if (back.refundedAt && back.method) { <div class="small text-secondary">{{ i18n.t('method.' + back.method | textKey) }} · {{ i18n.date(back.refundedAt) }}</div> }
                      }
                    </td>
                    <td [attr.data-label]="i18n.t('status')"><span class="status" [attr.data-status]="it.status">{{ i18n.t((refunds() ? 'refund.' : 'payment.') + it.status | textKey) }}</span></td>
                    <td class="text-end"><button class="btn btn-sm btn-outline-secondary" [attr.aria-label]="i18n.t('details') + ': ' + it.student.fullName" (click)="dialog.open(it.bookingId)">{{ i18n.t('details') }}</button></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="pageNumber()" [totalPages]="result.totalPages" [total]="result.totalItems" [size]="result.size" (go)="goTo($event)" (sizeChange)="resize($event)" />
        }
      } @else { <app-load-state /> }
    </div>
    <app-booking-dialog #dialog />
  `,
})
export class PaymentsPage extends ListPage {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);

  /** `refunds`, or nothing for the payments. */
  readonly view = input<string>();
  readonly status = input<string>();
  /** The id of one. The same goes for the one below. */
  readonly teacher = input<string>();
  readonly parent = input<string>();
  /** The first and last day on which a payment is due. */
  readonly from = input<string>();
  readonly to = input<string>();
  protected readonly refunds = computed(() => this.view() === 'refunds');
  protected readonly statuses = computed<readonly string[]>(() => (this.refunds() ? REFUND_STATUSES : PAYMENT_STATUSES));
  protected readonly filtered = computed(() => !!(this.q() || this.status() || this.teacher() || this.parent() || this.from() || this.to()));
  protected readonly person = rxResource({ params: () => this.teacher() ?? this.parent(), stream: ({ params }) => this.api.user(params) });
  protected readonly totals = rxResource({
    params: () => ({ teacherId: this.teacher(), userId: this.parent() }),
    stream: ({ params }) => this.api.money(params),
  });
  protected readonly list = rxResource({
    params: () => ({
      refunds: this.refunds(),
      filter: { search: this.q(), status: this.status(), teacherId: this.teacher(), userId: this.parent(), from: this.from(), to: this.to(), page: this.pageNumber(), size: this.size() },
    }),
    stream: ({ params }): Observable<Page<Payment | Refund>> => (params.refunds ? this.api.refunds(params.filter) : this.api.payments(params.filter)),
  });
  protected readonly shown = this.keepRows(this.list);

  protected payment(row: Payment | Refund): Payment | null {
    return 'dueDate' in row ? row : null;
  }

  protected refund(row: Payment | Refund): Refund | null {
    return 'refundedAt' in row ? row : null;
  }

  protected selected(event: Event): string | null {
    return (event.target as HTMLSelectElement).value || null;
  }
}
