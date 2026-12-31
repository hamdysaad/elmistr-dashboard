import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { Plan } from '../core/models';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';

/** Settings: how many students each plan allows, what it costs, and whether the limits count. */
@Component({
  selector: 'app-plan-settings',
  imports: [FormsModule, LoadState, TextKeyPipe],
  template: `
    <h1 class="h3 mb-1">{{ i18n.t('plans') }}</h1>
    <p class="text-secondary mb-4">{{ i18n.t('plansHint') }}</p>
    @if (settings.value(); as shown) {
      <section class="card p-4 mb-4">
        <div class="form-check form-switch mb-0">
          <input id="limits" type="checkbox" class="form-check-input" [checked]="shown.limitsOn" [disabled]="busy() || !mayChange()" (change)="askToSwitch($event)" aria-describedby="limits-hint" />
          <label for="limits" class="form-check-label fw-medium">{{ i18n.t('planLimits') }}</label>
        </div>
        <p id="limits-hint" class="text-secondary mt-2 mb-0">{{ i18n.t(shown.limitsOn ? 'limitsOnHint' : 'limitsOffHint') }}</p>
      </section>
      <section class="card">
        <div class="table-responsive">
          <table class="table table-stack stack-pairs align-middle mb-0">
            <thead>
              <tr>
                <th scope="col">{{ i18n.t('plan') }}</th>
                <th scope="col">{{ i18n.t('maxStudents') }}</th>
                <th scope="col">{{ i18n.t('monthlyPrice') }}</th>
                <th scope="col">{{ i18n.t('seasonPrice') }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (plan of shown.plans; track plan.code) {
                <tr>
                  <td class="fw-medium" [attr.data-label]="i18n.t('plan')">{{ i18n.t('plan.' + plan.code | textKey) }}</td>
                  <td [attr.data-label]="i18n.t('maxStudents')">{{ plan.maxStudents ?? i18n.t('noLimit') }}</td>
                  <td [attr.data-label]="i18n.t('monthlyPrice')">{{ plan.monthlyPrice }} {{ i18n.t('egp') }}</td>
                  <td [attr.data-label]="i18n.t('seasonPrice')">{{ plan.seasonPrice }} {{ i18n.t('egp') }}</td>
                  <td class="text-end">
                    @if (mayChange()) {
                      <button class="btn btn-sm btn-outline-secondary" (click)="edit(plan)" [attr.aria-label]="i18n.t('edit') + ': ' + (i18n.t('plan.' + plan.code | textKey))">{{ i18n.t('edit') }}</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    } @else {
      <div class="card"><app-load-state [error]="settings.error()" (retry)="settings.reload()" /></div>
    }

    <dialog #box aria-labelledby="plan-title">
      <form (ngSubmit)="save()" novalidate>
        @if (plan(); as open) {
          <div class="vstack gap-3 p-4">
            <h2 id="plan-title" class="h5 mb-0">{{ i18n.t('editPlan') }}: {{ i18n.t('plan.' + open.code | textKey) }}</h2>
            <p class="text-secondary mb-0">{{ i18n.t('editPlanHint') }}</p>
            @for (field of fields(); track field) {
              <div>
                <label class="form-label" [for]="'plan-' + field">{{ i18n.t(field) }}@if (field !== 'maxStudents') { <span class="text-secondary fw-normal">&ngsp;({{ i18n.t('egp') }})</span> }</label>
                <input [id]="'plan-' + field" [name]="field" type="number" min="0" step="1" class="form-control" [class.is-invalid]="invalid()[field]" [ngModel]="open[field]" (ngModelChange)="set(field, $event)" />
                @if (invalid()[field]; as text) { <div class="invalid-feedback">{{ text }}</div> }
              </div>
            }
            @if (error()) { <div class="alert alert-danger mb-0" role="alert">{{ error() }}</div> }
          </div>
        }
        <div class="dialog-footer">
          <button type="button" class="btn btn-outline-secondary" (click)="box.close()">{{ i18n.t('cancel') }}</button>
          <button class="btn btn-primary" [disabled]="busy()">{{ i18n.t('save') }}</button>
        </div>
      </form>
    </dialog>

    <dialog #confirm aria-labelledby="limits-title">
      <div class="p-4">
        <h2 id="limits-title" class="h5">{{ i18n.t('limitsQuestion') }}</h2>
        <p class="mb-0">{{ i18n.t('limitsExplain') }}</p>
      </div>
      <div class="dialog-footer">
        <button type="button" class="btn btn-outline-secondary" (click)="confirm.close()">{{ i18n.t('cancel') }}</button>
        <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="confirm.close(); switchTo(true)">{{ i18n.t('turnOnLimits') }}</button>
      </div>
    </dialog>
  `,
})
export class PlanSettingsPage {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  private readonly confirm = viewChild.required<ElementRef<HTMLDialogElement>>('confirm');

  protected readonly mayChange = computed(() => this.auth.can('PLAN_UPDATE'));
  protected readonly settings = rxResource({ stream: () => this.api.planSettings() });
  /** A copy, in the open dialog. */
  protected readonly plan = signal<Plan | null>(null);
  protected readonly error = signal('');
  protected readonly invalid = signal<Record<string, string>>({});
  protected readonly busy = signal(false);

  /** The free plan has no price, and the biggest has no limit. */
  protected readonly fields = computed(() => {
    const code = this.plan()?.code;
    if (code === 'FREE') return ['maxStudents'] as const;
    return code === 'MAX' ? (['monthlyPrice', 'seasonPrice'] as const) : (['maxStudents', 'monthlyPrice', 'seasonPrice'] as const);
  });

  protected edit(plan: Plan): void {
    this.plan.set({ ...plan });
    this.error.set('');
    this.invalid.set({});
    this.box().nativeElement.showModal();
  }

  protected set(field: 'maxStudents' | 'monthlyPrice' | 'seasonPrice', value: number): void {
    this.plan.update((plan) => plan && { ...plan, [field]: value });
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      this.settings.set(await firstValueFrom(this.api.updatePlan(this.plan()!)));
      this.box().nativeElement.close();
      this.toast.show(this.i18n.t('saved'));
    } catch (error) {
      const { message, fields } = this.errors.read(error);
      this.error.set(message);
      this.invalid.set(fields);
    } finally {
      this.busy.set(false);
    }
  }

  /** Turning them on can lock groups of teachers at once, so that is asked first. */
  protected askToSwitch(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.checked) {
      void this.switchTo(false);
      return;
    }
    input.checked = false;
    this.confirm().nativeElement.showModal();
  }

  protected async switchTo(on: boolean): Promise<void> {
    this.busy.set(true);
    try {
      this.settings.set(await firstValueFrom(this.api.setPlanLimits(on)));
      this.toast.show(this.i18n.t('saved'));
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
      this.settings.reload();
    } finally {
      this.busy.set(false);
    }
  }
}
