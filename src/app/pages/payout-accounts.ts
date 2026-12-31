import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { PAYOUT_STATUSES } from '../core/models';
import { Pager } from '../core/pager';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';

/** Where teachers want their online money. Someone registers each with the payment gateway, and enters its number here. */
@Component({
  selector: 'app-payout-accounts',
  imports: [FormsModule, LoadState, Pager, RouterLink, TextKeyPipe],
  template: `
    <header class="mb-4">
      <h1 class="h3 mb-1">{{ i18n.t('payoutAccounts') }}</h1>
      <p class="text-secondary mb-0">{{ i18n.t('payoutAccountsHint') }}</p>
    </header>
    <div class="card">
      <div class="d-flex flex-wrap gap-3 p-3 border-bottom">
        <div class="status-tabs" role="group" [attr.aria-label]="i18n.t('status')">
          <button [class.active]="!status()" [attr.aria-pressed]="!status()" (click)="filter({ status: null })">{{ i18n.t('all') }}</button>
          @for (option of statuses; track option) {
            <button [class.active]="option === status()" [attr.aria-pressed]="option === status()" (click)="filter({ status: option })">{{ i18n.t('payout.' + option | textKey) }}</button>
          }
        </div>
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
            <i class="bi bi-wallet2" aria-hidden="true"></i>
            <h2 class="h5 mb-0">{{ i18n.t(filtered() ? 'noResults' : 'noPayoutAccounts') }}</h2>
            @if (filtered()) { <button class="btn btn-outline-secondary" (click)="filter({ q: null, status: null })">{{ i18n.t('clearFilters') }}</button> }
          </div>
        } @else {
          <div class="table-responsive" [class.refreshing]="list.isLoading()" [attr.aria-busy]="list.isLoading()">
            <table class="table table-stack stack-pairs align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">{{ i18n.t('role.TEACHER') }}</th>
                  <th scope="col">{{ i18n.t('payoutAccount') }}</th>
                  <th scope="col">{{ i18n.t('merchantId') }}</th>
                  <th scope="col">{{ i18n.t('sentOn') }}</th>
                  <th scope="col">{{ i18n.t('status') }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (it of result.items; track it.teacher.id) {
                  <tr>
                    <td><a class="fw-medium" [routerLink]="['/users', it.teacher.id]"><bdi>{{ it.teacher.fullName }}</bdi></a></td>
                    <td [attr.data-label]="i18n.t('payoutAccount')">{{ i18n.t('payout.' + it.account.kind | textKey) }}, {{ i18n.t('endsWith') }} <bdi>{{ it.account.ending }}</bdi><div class="small text-secondary"><bdi>{{ it.account.holderName }}</bdi></div></td>
                    <td [attr.data-label]="i18n.t('merchantId')"><bdi>{{ it.merchantId ?? '–' }}</bdi></td>
                    <td [attr.data-label]="i18n.t('sentOn')">{{ i18n.date(it.account.sentAt) }}</td>
                    <td [attr.data-label]="i18n.t('status')"><span class="status" [attr.data-status]="it.account.status">{{ i18n.t('payout.' + it.account.status | textKey) }}</span>@if (it.account.rejectReason) { <div class="small text-secondary"><bdi>{{ it.account.rejectReason }}</bdi></div> }</td>
                    <td class="text-end">@if (auth.can('PAYOUT_ACCOUNT_UPDATE')) { <button class="btn btn-sm btn-outline-secondary" [attr.aria-label]="i18n.t('check') + ': ' + it.teacher.fullName" (click)="open(it.teacher.id)">{{ i18n.t('check') }}</button> }</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="pageNumber()" [totalPages]="result.totalPages" [total]="result.totalItems" [size]="result.size" (go)="goTo($event)" (sizeChange)="resize($event)" />
        }
      } @else { <app-load-state /> }
    </div>
    <dialog #box aria-labelledby="payout-title" (close)="chosen.set(null)">
      <form (ngSubmit)="save(true)" novalidate>
        <div class="vstack gap-3 p-4">
          <h2 id="payout-title" class="h5 mb-0">{{ i18n.t('checkAccount') }}</h2>
          @if (details.hasValue()) {
            @let it = details.value();
            <dl class="details mb-0" style="grid-template-columns: 1fr 1fr">
              <div><dt>{{ i18n.t('role.TEACHER') }}</dt><dd><bdi>{{ it.teacher.fullName }}</bdi>@if (it.phone) { <div class="small text-secondary"><bdi dir="ltr">{{ it.phone }}</bdi></div> }</dd></div>
              <div><dt>{{ i18n.t('nameOnAccount') }}</dt><dd><bdi>{{ it.account.holderName }}</bdi></dd></div>
              <div style="grid-column: 1 / -1"><dt>{{ i18n.t('payout.' + it.account.kind | textKey) }}</dt><dd class="text-break">@if (it.number) { <bdi dir="ltr">{{ it.number }}</bdi> } @else { {{ i18n.t('numberLost') }} }</dd></div>
            </dl>
            <p class="text-secondary mb-0">{{ i18n.t('checkAccountHint') }}</p>
            <div>
              <label class="form-label" for="merchant-id">{{ i18n.t('merchantId') }}</label>
              <input id="merchant-id" name="merchantId" class="form-control" [class.is-invalid]="problems()['merchantId']" [(ngModel)]="merchantId" inputmode="numeric" maxlength="18" dir="ltr" autocomplete="off" />
              @if (problems()['merchantId']; as text) { <div class="invalid-feedback" role="alert">{{ text }}</div> } @else { <div class="form-text">{{ i18n.t('merchantIdHint') }}</div> }
            </div>
            <div>
              <label class="form-label" for="payout-reason">{{ i18n.t('reasonToReject') }}</label>
              <textarea id="payout-reason" name="reason" class="form-control" rows="2" maxlength="500" dir="auto" [class.is-invalid]="problems()['reason']" [(ngModel)]="reason"></textarea>
              @if (problems()['reason']; as text) { <div class="invalid-feedback" role="alert">{{ text }}</div> }
            </div>
            @if (error()) { <div class="alert alert-danger mb-0" role="alert">{{ error() }}</div> }
          } @else { <app-load-state [error]="details.error()" (retry)="details.reload()" /> }
        </div>
        <div class="dialog-footer">
          <button type="button" class="btn btn-outline-secondary" (click)="box.close()">{{ i18n.t('cancel') }}</button>
          <button type="button" class="btn btn-outline-danger" [disabled]="busy() || !details.hasValue()" (click)="save(false)">{{ i18n.t('reject') }}</button>
          <button class="btn btn-primary" [disabled]="busy() || !details.hasValue()">{{ i18n.t('approve') }}</button>
        </div>
      </form>
    </dialog>
  `,
})
export class PayoutAccountsPage extends ListPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');

  readonly status = input<string>();
  protected readonly statuses = PAYOUT_STATUSES;
  protected readonly filtered = computed(() => !!(this.q() || this.status()));
  protected readonly list = rxResource({
    params: () => ({ search: this.q(), status: this.status(), page: this.pageNumber(), size: this.size() }),
    stream: ({ params }) => this.api.payoutAccounts(params),
  });
  protected readonly shown = this.keepRows(this.list);
  protected readonly chosen = signal<string | null>(null);
  protected readonly details = rxResource({ params: () => this.chosen() ?? undefined, stream: ({ params }) => this.api.payoutAccount(params) });
  protected readonly merchantId = signal('');
  protected readonly reason = signal('');
  protected readonly problems = signal<Record<string, string>>({});
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  protected open(teacherId: string): void {
    const row = this.shown()?.items.find((it) => it.teacher.id === teacherId);
    this.merchantId.set(row?.merchantId ?? '');
    this.reason.set('');
    this.problems.set({});
    this.error.set('');
    this.chosen.set(teacherId);
    this.box().nativeElement.showModal();
  }

  protected async save(approved: boolean): Promise<void> {
    const teacherId = this.chosen();
    if (!teacherId || this.busy() || !this.details.hasValue()) return;
    this.busy.set(true);
    this.problems.set({});
    this.error.set('');
    try {
      await firstValueFrom(this.api.checkPayoutAccount(teacherId, { approved, merchantId: this.merchantId().trim() || null, reason: this.reason().trim() || null }));
      this.box().nativeElement.close();
      this.toast.show(this.i18n.t('saved'));
      this.list.reload();
    } catch (error) {
      const { message, fields } = this.errors.read(error);
      this.problems.set(fields);
      if (!Object.keys(fields).length) this.error.set(message);
    } finally {
      this.busy.set(false);
    }
  }
}
