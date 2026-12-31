import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { STORES, STORE_PURCHASE_STATUSES, StorePurchase } from '../core/models';
import { Pager } from '../core/pager';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';

/** What teachers bought in Google Play and the App Store, with what they paid. */
@Component({
  selector: 'app-store-purchases',
  imports: [LoadState, Pager, RouterLink, TextKeyPipe],
  template: `
    <header class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
      <div>
        <h1 class="h3 mb-1">{{ i18n.t('storePurchases') }}</h1>
        <p class="text-secondary mb-0">{{ i18n.t('storePurchasesHint') }}</p>
      </div>
      <a class="btn btn-outline-secondary" routerLink="/subscriptions">{{ i18n.t('subscriptions') }}</a>
    </header>
    <div class="card">
      <div class="d-flex flex-wrap gap-3 p-3 border-bottom">
        <div class="status-tabs" role="group" [attr.aria-label]="i18n.t('store')">
          <button [class.active]="!store()" [attr.aria-pressed]="!store()" (click)="filter({ store: null })">{{ i18n.t('all') }}</button>
          @for (option of stores; track option) {
            <button [class.active]="option === store()" [attr.aria-pressed]="option === store()" (click)="filter({ store: option })">{{ i18n.t('store.' + option | textKey) }}</button>
          }
        </div>
        <select class="form-select role-filter" (change)="choose($event)" [attr.aria-label]="i18n.t('status')">
          <option value="" [selected]="!status() && !needsReview()">{{ i18n.t('allStatuses') }}</option>
          @for (option of statuses; track option) { <option [value]="option" [selected]="option === status()">{{ i18n.t('bought.' + option | textKey) }}</option> }
          <option value="REVIEW" [selected]="needsReview()">{{ i18n.t('mustSortOut') }}</option>
        </select>
        <div class="search flex-grow-1">
          <i class="bi bi-search" aria-hidden="true"></i>
          <input type="search" class="form-control" [value]="q() ?? ''" (input)="searchLater($event)" [placeholder]="i18n.t('searchTeacher')" [attr.aria-label]="i18n.t('searchTeacher')" dir="auto" />
        </div>
      </div>
      @if (list.error()) {
        <app-load-state [error]="list.error()" (retry)="list.reload()" />
      } @else if (shown(); as result) {
        @if (result.totalItems === 0) {
          <div class="empty">
            <i class="bi bi-bag" aria-hidden="true"></i>
            <h2 class="h5 mb-0">{{ i18n.t(filtered() ? 'noResults' : 'noStorePurchases') }}</h2>
            @if (filtered()) { <button class="btn btn-outline-secondary" (click)="filter({ q: null, store: null, status: null, needsReview: null })">{{ i18n.t('clearFilters') }}</button> }
          </div>
        } @else {
          <div class="table-responsive" [class.refreshing]="list.isLoading()" [attr.aria-busy]="list.isLoading()">
            <table class="table table-stack stack-pairs align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">{{ i18n.t('role.TEACHER') }}</th>
                  <th scope="col">{{ i18n.t('plan') }}</th>
                  <th scope="col">{{ i18n.t('store') }}</th>
                  <th scope="col">{{ i18n.t('payments') }}</th>
                  <th scope="col">{{ i18n.t('status') }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (it of result.items; track it.id) {
                  <tr>
                    <td><a class="fw-medium" [routerLink]="['/users', it.teacher.id]"><bdi>{{ it.teacher.fullName }}</bdi></a></td>
                    <td [attr.data-label]="i18n.t('plan')">{{ i18n.t('plan.' + it.plan | textKey) }}<div class="small text-secondary">{{ i18n.t('period.' + it.period | textKey) }}</div></td>
                    <td [attr.data-label]="i18n.t('store')">{{ i18n.t('store.' + it.store | textKey) }}@if (it.isTest) { &ngsp;<span class="role-tag">{{ i18n.t('testMode') }}</span> }</td>
                    <td [attr.data-label]="i18n.t('payments')">
                      @for (paid of it.payments; track paid.id) {
                        <div [class.mt-2]="!$first">@if (paid.amount !== null) { {{ i18n.number(paid.amount) }}&ngsp;<bdi>{{ paid.currency === 'EGP' ? i18n.t('egp') : paid.currency }}</bdi> } @else { {{ i18n.t('amountUnknown') }} }@if (paid.refundedAt) { &ngsp;<span class="text-danger small">{{ i18n.t('bought.REFUNDED') }}</span> }
                          <div class="small text-secondary">{{ i18n.date(paid.paidAt) }} · <bdi>{{ paid.orderId }}</bdi></div>
                        </div>
                      } @empty { – }
                    </td>
                    <td [attr.data-label]="i18n.t('status')">
                      <span class="status" [attr.data-status]="it.status">{{ i18n.t('bought.' + it.status | textKey) }}</span>
                      @if (it.status === 'PAID' && it.expiresAt) { <div class="small text-secondary">{{ i18n.t(it.renews ? 'renewsOn' : 'endsOn') }} {{ i18n.date(it.expiresAt) }}</div> }
                      @if (it.needsReview) { <div class="small text-danger">{{ i18n.t('mustSortOut') }}</div> }
                    </td>
                    <td class="text-end">@if (it.needsReview && auth.can('PLAN_UPDATE')) { <button class="btn btn-sm btn-outline-secondary" [disabled]="busy" [attr.aria-label]="i18n.t('sortedOut') + ': ' + it.teacher.fullName" (click)="markReviewed(it)">{{ i18n.t('sortedOut') }}</button> }</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="pageNumber()" [totalPages]="result.totalPages" [total]="result.totalItems" [size]="result.size" (go)="goTo($event)" (sizeChange)="resize($event)" />
        }
      } @else { <app-load-state /> }
    </div>
  `,
})
export class StorePurchasesPage extends ListPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);

  readonly store = input<string>();
  readonly status = input<string>();
  /** `true`, or nothing. */
  readonly needsReview = input<string>();
  protected readonly stores = STORES;
  protected readonly statuses = STORE_PURCHASE_STATUSES;
  protected busy = false;
  protected readonly filtered = computed(() => !!(this.q() || this.store() || this.status() || this.needsReview()));
  protected readonly list = rxResource({
    params: () => ({ search: this.q(), store: this.store(), status: this.status(), needsReview: this.needsReview(), page: this.pageNumber(), size: this.size() }),
    stream: ({ params }) => this.api.storePurchases(params),
  });
  protected readonly shown = this.keepRows(this.list);

  protected choose(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.filter(value === 'REVIEW' ? { status: null, needsReview: 'true' } : { status: value || null, needsReview: null });
  }

  protected async markReviewed(row: StorePurchase): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await firstValueFrom(this.api.markStorePurchaseReviewed(row.id));
      this.toast.show(this.i18n.t('saved'));
      this.list.reload();
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      this.busy = false;
    }
  }
}
