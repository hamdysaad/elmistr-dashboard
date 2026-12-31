import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { PaymentGateway } from '../core/models';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';
import { StoreSettingsPart } from './store-settings';

/** Settings: the companies that take the payments of parents, and the stores that take those of teachers. */
@Component({
  selector: 'app-payment-settings',
  imports: [FormsModule, LoadState, StoreSettingsPart, TextKeyPipe],
  templateUrl: './payment-settings.html',
})
export class PaymentSettingsPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');

  protected readonly mayChange = computed(() => this.auth.can('PAYMENT_GATEWAY_UPDATE'));
  protected readonly settings = rxResource({ stream: () => this.api.paymentSettings() });

  /** The gateway in the open dialog. */
  protected readonly gateway = signal<PaymentGateway | null>(null);
  protected readonly values = signal<Record<string, string>>({});
  protected readonly error = signal('');
  protected readonly invalid = signal<Record<string, string>>({});
  protected readonly busy = signal(false);

  protected failedLast(gateway: PaymentGateway): boolean {
    return !!gateway.lastFailedAt && (!gateway.lastUsedAt || gateway.lastFailedAt > gateway.lastUsedAt);
  }

  protected edit(gateway: PaymentGateway): void {
    this.gateway.set(gateway);
    this.values.set({ ...gateway.settings });
    this.error.set('');
    this.invalid.set({});
    this.box().nativeElement.showModal();
  }

  protected setValue(field: string, value: string): void {
    this.values.update((values) => ({ ...values, [field]: value }));
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const gateway = this.gateway()!;
      const settings = Object.fromEntries(gateway.fields.map((field) => [field.name, this.values()[field.name] ?? '']));
      await firstValueFrom(this.api.updatePaymentGateway(gateway.id, settings));
      this.box().nativeElement.close();
      // So that no secret stays in the page.
      this.values.set({});
      this.toast.show(this.i18n.t('saved'));
      this.settings.reload();
    } catch (error) {
      const { message, fields } = this.errors.read(error);
      this.error.set(message);
      this.invalid.set(fields);
    } finally {
      this.busy.set(false);
    }
  }

  protected setActive(gateway: PaymentGateway, event: Event): Promise<void> {
    return this.run(() => firstValueFrom(this.api.setPaymentGatewayActive(gateway.id, (event.target as HTMLInputElement).checked)));
  }

  protected move(gateways: PaymentGateway[], index: number, by: -1 | 1): Promise<void> {
    const ids = gateways.map((it) => it.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    return this.run(() => firstValueFrom(this.api.orderPaymentGateways(ids)));
  }

  private async run(action: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.toast.show(this.i18n.t('saved'));
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      this.settings.reload(); // Also puts a refused switch back.
      this.busy.set(false);
    }
  }
}
