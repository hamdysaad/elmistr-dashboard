import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { ONLINE_PAYMENT_STATUSES, OnlinePayment } from '../core/models';
import { Pager } from '../core/pager';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';
import { BookingDialog } from './booking-dialog';

/** Every time that a parent tried to pay online, and the money that has to go back. */
@Component({
  selector: 'app-online-payments',
  imports: [BookingDialog, LoadState, Pager, RouterLink, TextKeyPipe],
  template: `
    <header class="mb-4">
      <h1 class="h3 mb-1">{{ i18n.t('onlinePayments') }}</h1>
      <p class="text-secondary mb-0">{{ i18n.t('onlinePaymentsHint') }}</p>
    </header>
    <div class="card">
      <div class="d-flex flex-wrap gap-3 p-3 border-bottom">
        <div class="status-tabs" role="group" [attr.aria-label]="i18n.t('payments')">
          <button routerLink="/payments" [queryParams]="{ teacher: teacher(), parent: parent() }">{{ i18n.t('payments') }}</button>
          <button routerLink="/payments" [queryParams]="{ view: 'refunds', teacher: teacher(), parent: parent() }">{{ i18n.t('refunds') }}</button>
          <button class="active" aria-pressed="true">{{ i18n.t('onlinePayments') }}</button>
        </div>
        <select class="form-select role-filter" (change)="choose($event)" [attr.aria-label]="i18n.t('status')">
          <option value="" [selected]="!status() && !needsReview()">{{ i18n.t('allStatuses') }}</option>
          @for (option of statuses; track option) { <option [value]="option" [selected]="option === status()">{{ i18n.t('online.' + option | textKey) }}</option> }
          <option value="REVIEW" [selected]="needsReview()">{{ i18n.t('mustGoBack') }}</option>
        </select>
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
            <i class="bi bi-credit-card" aria-hidden="true"></i>
            <h2 class="h5 mb-0">{{ i18n.t(filtered() ? 'noResults' : 'noPaymentsYet') }}</h2>
            @if (filtered()) { <button class="btn btn-outline-secondary" (click)="filter({ q: null, status: null, needsReview: null, teacher: null, parent: null })">{{ i18n.t('clearFilters') }}</button> }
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
                  <th scope="col">{{ i18n.t('receipt') }}</th>
                  <th scope="col">{{ i18n.t('status') }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (it of result.items; track it.payment.id) {
                  <tr>
                    <td><button class="btn btn-link p-0 fw-medium text-start" (click)="dialog.open(it.payment.bookingId)"><bdi>{{ it.student.fullName }}</bdi></button></td>
                    <td [attr.data-label]="i18n.t('role.TEACHER')"><a [routerLink]="['/users', it.teacher.id]"><bdi>{{ it.teacher.fullName }}</bdi></a></td>
                    <td [attr.data-label]="i18n.t('parent')"><a [routerLink]="['/users', it.parent.id]"><bdi>{{ it.parent.fullName }}</bdi></a></td>
                    <td class="text-nowrap" [attr.data-label]="i18n.t('amount')">{{ i18n.number(it.payment.amount) }} {{ i18n.t('egp') }}<div class="small text-secondary">{{ i18n.t('method.' + it.payment.way | textKey) }}@if (it.payment.cardEnding) {&ngsp;<bdi>{{ it.payment.cardEnding }}</bdi> }</div></td>
                    <td [attr.data-label]="i18n.t('receipt')">@if (it.payment.receiptNumber) { <bdi>{{ it.payment.receiptNumber }}</bdi> } @else { – }@if (it.payment.paidAt) { <div class="small text-secondary">{{ i18n.dateTime(it.payment.paidAt) }}</div> }</td>
                    <td [attr.data-label]="i18n.t('status')"><span class="status" [attr.data-status]="it.payment.status">{{ i18n.t('online.' + it.payment.status | textKey) }}</span>@if (it.payment.needsReview) { <div class="small text-danger">{{ i18n.t('mustGoBack') }}</div> }</td>
                    <td class="text-end">@if (it.payment.needsReview && auth.can('BOOKING_UPDATE')) { <button class="btn btn-sm btn-outline-secondary" [disabled]="busy" [attr.aria-label]="i18n.t('wentBack') + ': ' + it.student.fullName" (click)="markReviewed(it)">{{ i18n.t('wentBack') }}</button> }</td>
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
export class OnlinePaymentsPage extends ListPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);

  readonly status = input<string>();
  /** `true`, or nothing. */
  readonly needsReview = input<string>();
  /** The id of one. The same goes for the one below. */
  readonly teacher = input<string>();
  readonly parent = input<string>();
  protected readonly statuses = ONLINE_PAYMENT_STATUSES;
  protected busy = false;
  protected readonly filtered = computed(() => !!(this.q() || this.status() || this.needsReview() || this.teacher() || this.parent()));
  protected readonly person = rxResource({ params: () => this.teacher() ?? this.parent(), stream: ({ params }) => this.api.user(params) });
  protected readonly list = rxResource({
    params: () => ({ search: this.q(), status: this.status(), needsReview: this.needsReview(), teacherId: this.teacher(), userId: this.parent(), page: this.pageNumber(), size: this.size() }),
    stream: ({ params }) => this.api.onlinePayments(params),
  });
  protected readonly shown = this.keepRows(this.list);

  protected choose(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.filter(value === 'REVIEW' ? { status: null, needsReview: 'true' } : { status: value || null, needsReview: null });
  }

  protected async markReviewed(row: OnlinePayment): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await firstValueFrom(this.api.markOnlinePaymentReviewed(row.payment.id));
      this.toast.show(this.i18n.t('saved'));
      this.list.reload();
    } catch (error) {
      this.toast.show(this.errors.read(error).message);
    } finally {
      this.busy = false;
    }
  }
}
