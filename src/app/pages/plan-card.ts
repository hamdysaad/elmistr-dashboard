import { Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { PLANS, PlanCode, PlanPeriod, TeacherPlan } from '../core/models';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';

/** The plan of a teacher, and the ones before it. */
@Component({
  selector: 'app-plan-card',
  imports: [FormsModule, LoadState, TextKeyPipe],
  template: `
    <section class="card">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 p-4 pb-3">
        <h2 class="h5 mb-0">{{ i18n.t('plan') }}</h2>
        @if (editable() && loaded.hasValue()) {
          <div class="d-flex gap-2">
            @if (loaded.value().current.period) { <button class="btn btn-sm btn-outline-danger" (click)="stopBox.showModal()">{{ i18n.t('endPlan') }}</button> }
            @if (loaded.value().renewal) { <button class="btn btn-sm btn-primary" (click)="error.set(''); renewBox.showModal()">{{ i18n.t('renewPlan') }} {{ i18n.t('plan.' + loaded.value().renewal!.plan | textKey) }}</button> }
            <button class="btn btn-sm btn-outline-secondary" (click)="open()">{{ i18n.t('givePlan') }}</button>
          </div>
        }
      </div>
      @if (loaded.value(); as shown) {
        @let current = shown.current;
        <div class="px-4 pb-4">
          <p class="mb-1"><span class="fw-medium">{{ i18n.t('plan.' + current.plan.code | textKey) }}</span>
            @if (current.period) { &ngsp;· {{ i18n.t('period.' + current.period | textKey) }} · {{ i18n.t('until') }} {{ i18n.day(current.endDate!) }} }
          </p>
          @if (current.store) { <p class="text-secondary mb-1">{{ i18n.t('boughtIn') }} {{ i18n.t('store.' + current.store | textKey) }}@if (current.renews) { · {{ i18n.t('renewsItself') }} }</p> }
          <p class="text-secondary mb-0">{{ i18n.t('ownStudents') }}: {{ current.studentCount }}@if (current.plan.maxStudents !== null) {&ngsp;{{ i18n.t('of') }} {{ current.plan.maxStudents }} }</p>
          @if (!current.limitsOn) { <p class="text-secondary small mt-2 mb-0">{{ i18n.t('limitsOffHint') }}</p> }
          @if (current.ended; as ended) {
            <p class="mt-2 mb-0">{{ i18n.t('plan.' + ended.plan | textKey) }}: {{ i18n.t('endedOn') }} {{ i18n.day(ended.endDate) }}. {{ i18n.t('canRenewUntil') }} {{ i18n.day(ended.renewUntil) }}.</p>
            @if (current.limitsOn) { <p class="text-secondary small mb-0">{{ i18n.t('renewHint') }}</p> }
          }
          @else if (shown.renewal; as last) { <p class="mt-2 mb-0">{{ i18n.t('plan.' + last.plan | textKey) }}: {{ i18n.t('endedOn') }} {{ i18n.day(last.endedOn) }}.</p> }
          @if (current.mustChooseGroups) { <p class="text-danger mt-2 mb-0">{{ i18n.t('mustChooseGroups') }}</p> }
          @if (withStatus(current.groups, 'FINISHING'); as groups) {
            @if (groups.length) { <p class="mt-2 mb-0">{{ i18n.t('finishingGroups') }}: @for (it of groups; track it.id) { <bdi>{{ it.name }}</bdi> ({{ i18n.t('until') }} {{ i18n.day(it.paidUntil!) }}){{ $last ? '' : ', ' }} }</p> }
          }
          @if (withStatus(current.groups, 'READ_ONLY'); as groups) {
            @if (groups.length) { <p class="mt-2 mb-0">{{ i18n.t('lockedGroups') }}: @for (it of groups; track it.id) { <bdi>{{ it.name }}</bdi>{{ $last ? '' : ', ' }} }</p> }
          }
        </div>
        @if (shown.history.length) {
          <div class="table-responsive border-top">
            <table class="table table-stack align-middle mb-0">
              <caption class="caption-top px-4">{{ i18n.t('planHistory') }}</caption>
              <thead><tr><th scope="col">{{ i18n.t('plan') }}</th><th scope="col">{{ i18n.t('dates') }}</th><th scope="col">{{ i18n.t('price') }}</th><th scope="col">{{ i18n.t('from') }}</th></tr></thead>
              <tbody>
                @for (it of shown.history; track it.id) {
                  <tr>
                    <td><span class="fw-medium">{{ i18n.t('plan.' + it.plan | textKey) }}</span><div class="small text-secondary">{{ i18n.t('period.' + it.period | textKey) }}</div></td>
                    <td [attr.data-label]="i18n.t('dates')">
                      <span class="text-nowrap">{{ i18n.day(it.startDate) }} –</span>&ngsp;<span class="text-nowrap">{{ i18n.day(it.endDate) }}</span>
                      @if (it.stoppedAt) { <div class="small text-secondary">{{ i18n.t('stoppedOn') }} {{ i18n.date(it.stoppedAt) }}</div> }
                    </td>
                    <td [attr.data-label]="i18n.t('price')">{{ it.price }} {{ i18n.t('egp') }}</td>
                    <td [attr.data-label]="i18n.t('from')">@if (it.givenBy; as by) { <bdi>{{ by.fullName }}</bdi> } @else if (it.store) { {{ i18n.t('store.' + it.store | textKey) }} } @else { – }
                      @if (it.cash; as cash) { <div class="small text-secondary">{{ i18n.t('receivedCash') }} {{ i18n.number(cash.amount) }} {{ i18n.t('egp') }} · {{ i18n.dateTime(cash.receivedAt) }}</div> }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      } @else { <app-load-state [error]="loaded.error()" (retry)="loaded.reload()" /> }
    </section>

    <dialog #box aria-labelledby="give-title">
      <form (ngSubmit)="give()" novalidate>
        <div class="vstack gap-3 p-4">
          <div>
            <h2 id="give-title" class="h5 mb-1">{{ i18n.t('givePlan') }}</h2>
            <div class="form-text mt-0">{{ i18n.t('givePlanHint') }}</div>
          </div>
          <div>
            <label class="form-label" for="give-plan">{{ i18n.t('plan') }}</label>
            <select id="give-plan" name="plan" class="form-select" [(ngModel)]="plan">
              @for (it of plans; track it) { <option [value]="it">{{ i18n.t('plan.' + it | textKey) }}</option> }
            </select>
          </div>
          <div>
            <label class="form-label" for="give-period">{{ i18n.t('howLong') }}</label>
            <select id="give-period" name="period" class="form-select" [(ngModel)]="period">
              <option value="MONTH">{{ i18n.t('period.MONTH') }}</option>
              <option value="SEASON">{{ i18n.t('period.SEASON') }}</option>
            </select>
          </div>
          @if (error()) { <div class="alert alert-danger mb-0" role="alert">{{ error() }}</div> }
        </div>
        <div class="dialog-footer">
          <button type="button" class="btn btn-outline-secondary" (click)="box.close()">{{ i18n.t('cancel') }}</button>
          <button class="btn btn-primary" [disabled]="busy()">{{ i18n.t('givePlan') }}</button>
        </div>
      </form>
    </dialog>

    <dialog #renewBox aria-labelledby="renew-title">
      @if (loaded.value()?.renewal; as renewal) {
        <div class="p-4">
          <h2 id="renew-title" class="h5">{{ i18n.t('renewPlan') }}</h2>
          <p class="mb-2"><span class="fw-medium">{{ i18n.t('plan.' + renewal.plan | textKey) }}</span>&ngsp;· {{ i18n.t('period.' + renewal.period | textKey) }}@if (renewal.endDate) { · {{ i18n.t('until') }} {{ i18n.day(renewal.endDate) }} }</p>
          @if (renewal.endDate) {
            <p class="fs-5 fw-medium mb-2">{{ i18n.number(renewal.price) }} {{ i18n.t('egp') }}, {{ i18n.t('inCash') }}</p>
            <p class="text-secondary mb-0">{{ i18n.t('renewPlanHint') }}</p>
          } @else { <p class="text-danger mb-0">{{ i18n.t('renewNeedsSeason') }}</p> }
          @if (error()) { <div class="alert alert-danger mt-3 mb-0" role="alert">{{ error() }}</div> }
        </div>
        <div class="dialog-footer">
          <button type="button" class="btn btn-outline-secondary" (click)="renewBox.close()">{{ i18n.t('cancel') }}</button>
          <button type="button" class="btn btn-primary" [disabled]="busy() || !renewal.endDate" (click)="renew(renewBox)">{{ i18n.t('cashReceivedRenew') }}</button>
        </div>
      }
    </dialog>

    <dialog #stopBox aria-labelledby="stop-title">
      <div class="p-4">
        <h2 id="stop-title" class="h5">{{ i18n.t('endPlanQuestion') }}</h2>
        <p class="mb-0">{{ i18n.t('endPlanExplain') }}</p>
        @if (loaded.value()?.current?.renews) { <p class="text-danger mt-2 mb-0">{{ i18n.t('endRenewingExplain') }}</p> }
      </div>
      <div class="dialog-footer">
        <button type="button" class="btn btn-outline-secondary" (click)="stopBox.close()">{{ i18n.t('cancel') }}</button>
        <button type="button" class="btn btn-danger" [disabled]="busy()" (click)="stop(stopBox)">{{ i18n.t('endPlan') }}</button>
      </div>
    </dialog>
  `,
})
export class PlanCard {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  readonly teacherId = input.required<string>();
  readonly editable = input(false);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');

  protected readonly plans = PLANS.filter((it) => it !== 'FREE');
  protected readonly loaded = rxResource({
    params: () => this.teacherId(),
    stream: ({ params }) => this.api.teacherPlan(params),
  });
  protected readonly plan = signal<PlanCode>('START');
  protected readonly period = signal<PlanPeriod>('MONTH');
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  protected withStatus(groups: TeacherPlan['groups'], status: TeacherPlan['groups'][number]['status']): TeacherPlan['groups'] {
    return groups.filter((it) => it.status === status);
  }

  protected open(): void {
    const current = this.loaded.value()!.current;
    this.plan.set(current.period ? current.plan.code : 'START');
    this.period.set(current.period ?? 'MONTH');
    this.error.set('');
    this.box().nativeElement.showModal();
  }

  protected async give(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.api.givePlan(this.teacherId(), this.plan(), this.period()));
      this.box().nativeElement.close();
      this.toast.show(this.i18n.t('saved'));
      this.loaded.reload();
    } catch (error) {
      this.error.set(this.errors.read(error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected async renew(dialog: HTMLDialogElement): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.api.renewPlan(this.teacherId()));
      dialog.close();
      this.toast.show(this.i18n.t('saved'));
      this.loaded.reload();
    } catch (error) {
      this.error.set(this.errors.read(error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected async stop(dialog: HTMLDialogElement): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.endPlan(this.teacherId()));
      this.toast.show(this.i18n.t('saved'));
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      dialog.close();
      this.loaded.reload();
      this.busy.set(false);
    }
  }
}
