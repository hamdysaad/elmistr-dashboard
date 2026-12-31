import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { PLANS, PersonOption, SUBSCRIPTION_STATES } from '../core/models';
import { Pager } from '../core/pager';
import { SortHeader } from '../core/sort-header';
import { TextKeyPipe } from '../core/text-key.pipe';
import { PlanCard } from './plan-card';

/** The plans of all teachers, which an admin gives, makes longer and ends. */
@Component({
  selector: 'app-subscriptions',
  imports: [LoadState, Pager, PlanCard, RouterLink, SortHeader, TextKeyPipe],
  template: `
    <header class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
      <div>
        <h1 class="h3 mb-1">{{ i18n.t('subscriptions') }}</h1>
        <p class="text-secondary mb-0">{{ i18n.t('subscriptionsHint') }}</p>
      </div>
      <div class="d-flex flex-wrap gap-2">
        <a class="btn btn-outline-secondary" routerLink="/store-purchases">{{ i18n.t('storePurchases') }}</a>
        <a class="btn btn-outline-secondary" routerLink="/settings/plans">{{ i18n.t('limitsAndPrices') }}</a>
      </div>
    </header>
    <div class="card">
      <div class="d-flex flex-wrap gap-3 p-3 border-bottom">
        <div class="status-tabs" role="group" [attr.aria-label]="i18n.t('status')">
          <button [class.active]="!state()" [attr.aria-pressed]="!state()" (click)="filter({ state: null })">{{ i18n.t('all') }}</button>
          @for (option of states; track option) {
            <button [class.active]="option === state()" [attr.aria-pressed]="option === state()" (click)="filter({ state: option })">{{ i18n.t('subscription.' + option | textKey) }}</button>
          }
        </div>
        <select class="form-select role-filter" (change)="filter({ plan: selected($event) })" [attr.aria-label]="i18n.t('plan')">
          <option value="" [selected]="!plan()">{{ i18n.t('allPlans') }}</option>
          @for (option of plans; track option) { <option [value]="option" [selected]="option === plan()">{{ i18n.t('plan.' + option | textKey) }}</option> }
        </select>
        <div class="search flex-grow-1">
          <i class="bi bi-search" aria-hidden="true"></i>
          <input type="search" class="form-control" [value]="q() ?? ''" (input)="searchLater($event)" [placeholder]="i18n.t('searchTeacher')" [attr.aria-label]="i18n.t('searchTeacher')" dir="auto" />
        </div>
      </div>
      @if (subscriptions.error()) {
        <app-load-state [error]="subscriptions.error()" (retry)="subscriptions.reload()" />
      } @else if (shown(); as result) {
        @if (result.totalItems === 0) {
          <div class="empty">
            <i class="bi bi-stars" aria-hidden="true"></i>
            <h2 class="h5 mb-0">{{ i18n.t(filtered() ? 'noResults' : 'noTeachersYet') }}</h2>
            @if (filtered()) { <button class="btn btn-outline-secondary" (click)="filter({ q: null, plan: null, state: null })">{{ i18n.t('clearFilters') }}</button> }
          </div>
        } @else {
          <div class="table-responsive" [class.refreshing]="subscriptions.isLoading()" [attr.aria-busy]="subscriptions.isLoading()">
            <table class="table table-stack stack-pairs align-middle mb-0">
              <thead>
                <tr>
                  <th appSort="name" [current]="sort()" (sortChange)="filter({ sort: $event })">{{ i18n.t('role.TEACHER') }}</th>
                  <th scope="col">{{ i18n.t('plan') }}</th>
                  <th scope="col">{{ i18n.t('ends') }}</th>
                  <th scope="col">{{ i18n.t('students') }}</th>
                  <th scope="col">{{ i18n.t('status') }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (it of result.items; track it.teacher.id) {
                  <tr>
                    <td><a class="row-link fw-medium" [routerLink]="['/users', it.teacher.id]"><bdi>{{ it.teacher.fullName }}</bdi></a></td>
                    <td [attr.data-label]="i18n.t('plan')">
                      @if (it.ended ?? it.expired; as over) { {{ i18n.t('plan.' + over.plan | textKey) }}<div class="small text-secondary">{{ i18n.t('period.' + over.period | textKey) }}</div> }
                      @else { {{ i18n.t('plan.' + it.plan | textKey) }}@if (it.period) { <div class="small text-secondary">{{ i18n.t('period.' + it.period | textKey) }} · {{ i18n.number(it.price!) }} {{ i18n.t('egp') }}</div> } }
                    </td>
                    <td [attr.data-label]="i18n.t('ends')">
                      @if (it.endDate) { {{ i18n.day(it.endDate) }}@if (it.store) { <div class="small text-secondary">{{ i18n.t('store.' + it.store | textKey) }}@if (it.renews) { · {{ i18n.t('renewsItself') }} }</div> } }
                      @else if (it.expired; as expired) { {{ i18n.t('endedOn') }} {{ i18n.day(expired.endDate) }} }
                      @else if (it.ended; as ended) { {{ i18n.t('endedOn') }} {{ i18n.day(ended.endDate) }}<div class="small text-secondary">{{ i18n.t('canRenewUntil') }} {{ i18n.day(ended.renewUntil) }}</div> }
                      @else { – }
                    </td>
                    <td class="text-nowrap" [attr.data-label]="i18n.t('students')">{{ it.studentCount }}@if (it.maxStudents !== null) {&ngsp;{{ i18n.t('of') }} {{ it.maxStudents }} }</td>
                    <td [attr.data-label]="i18n.t('status')"><span class="status" [attr.data-status]="it.state">{{ i18n.t('subscription.' + it.state | textKey) }}</span></td>
                    <td class="text-end"><button class="btn btn-sm btn-outline-secondary" [attr.aria-label]="i18n.t(auth.can('PLAN_UPDATE') ? 'manage' : 'details') + ': ' + it.teacher.fullName" (click)="open(it.teacher)">{{ i18n.t(auth.can('PLAN_UPDATE') ? 'manage' : 'details') }}</button></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="pageNumber()" [totalPages]="result.totalPages" [total]="result.totalItems" [size]="result.size" (go)="goTo($event)" (sizeChange)="resize($event)" />
        }
      } @else { <app-load-state /> }
    </div>
    <!-- The dialogs inside also close, but only this one ends the work. -->
    <dialog #box aria-labelledby="subscription-title" (close)="closed($event)">
      <div class="p-4">
        <h2 id="subscription-title" class="h5 mb-3"><bdi>{{ chosen()?.fullName }}</bdi></h2>
        @if (chosen(); as teacher) { <app-plan-card [teacherId]="teacher.id" [editable]="auth.can('PLAN_UPDATE')" /> }
      </div>
      <div class="dialog-footer"><button class="btn btn-outline-secondary" (click)="box.close()">{{ i18n.t('close') }}</button></div>
    </dialog>
  `,
})
export class SubscriptionsPage extends ListPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');

  readonly plan = input<string>();
  readonly state = input<string>();
  protected readonly plans = PLANS;
  protected readonly states = SUBSCRIPTION_STATES;
  protected readonly chosen = signal<PersonOption | null>(null);
  protected readonly filtered = computed(() => !!(this.q() || this.plan() || this.state()));
  protected readonly subscriptions = rxResource({
    params: () => ({ search: this.q(), plan: this.plan(), state: this.state(), sort: this.sort(), page: this.pageNumber(), size: this.size() }),
    stream: ({ params }) => this.api.subscriptions(params),
  });
  protected readonly shown = this.keepRows(this.subscriptions);

  protected open(teacher: PersonOption): void {
    this.chosen.set(teacher);
    this.box().nativeElement.showModal();
  }

  protected closed(event: Event): void {
    if (event.target !== this.box().nativeElement) return;
    this.chosen.set(null);
    this.subscriptions.reload();
  }

  protected selected(event: Event): string | null {
    return (event.target as HTMLSelectElement).value || null;
  }
}
