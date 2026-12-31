import { Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { StoreAccount } from '../core/models';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';

/** A part of the payment settings: the stores in which teachers buy plans. */
@Component({
  selector: 'app-store-settings',
  imports: [FormsModule, LoadState, TextKeyPipe],
  template: `
    <h2 class="h4 mb-1">{{ i18n.t('appStores') }}</h2>
    <p class="text-secondary mb-3">{{ i18n.t('appStoresHint') }}</p>
    @if (settings.value(); as shown) {
      <section class="card mb-4">
        <div class="table-responsive">
          <table class="table table-stack stack-pairs align-middle mb-0">
            <thead>
              <tr>
                <th scope="col">{{ i18n.t('store') }}</th>
                <th scope="col">{{ i18n.t('providerOn') }}</th>
                <th scope="col">{{ i18n.t('testPurchases') }}</th>
                <th scope="col">{{ i18n.t('lastAnswer') }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (store of shown.stores; track store.type) {
                <tr>
                  <td class="fw-medium">{{ i18n.t('store.' + store.type | textKey) }}</td>
                  <td [attr.data-label]="i18n.t('providerOn')">
                    <div class="form-switch"><input type="checkbox" class="form-check-input" [checked]="store.active" [disabled]="busy() || !mayChange() || (!store.ready && !store.active)" (change)="setActive(store, $event)" [attr.aria-label]="i18n.t('providerOn') + ': ' + (i18n.t('store.' + store.type | textKey))" /></div>
                  </td>
                  <td [attr.data-label]="i18n.t('testPurchases')">
                    <div class="form-switch"><input type="checkbox" class="form-check-input" [checked]="store.allowsTests" [disabled]="busy() || !mayChange()" (change)="setTests(store, $event)" [attr.aria-label]="i18n.t('testPurchases') + ': ' + (i18n.t('store.' + store.type | textKey))" /></div>
                  </td>
                  <td [attr.data-label]="i18n.t('lastAnswer')">
                    @if (!store.ready) { <span [class]="store.active ? 'text-danger' : 'text-secondary'">{{ i18n.t('detailsMissing') }}</span> }
                    @else if (failedLast(store)) {
                      <span class="text-danger">{{ i18n.t('gatewayFailed') }} {{ i18n.dateTime(store.lastFailedAt) }}</span>
                      <bdi class="d-block small text-secondary text-break" dir="ltr">{{ store.lastError }}</bdi>
                    }
                    @else if (store.lastUsedAt) { {{ i18n.dateTime(store.lastUsedAt) }} }
                    @else { <span class="text-secondary">{{ i18n.t('neverUsed') }}</span> }
                  </td>
                  <td class="text-end">@if (mayChange()) { <button class="btn btn-sm btn-outline-secondary" (click)="edit(store)" [attr.aria-label]="i18n.t('edit') + ': ' + (i18n.t('store.' + store.type | textKey))">{{ i18n.t('edit') }}</button> }</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <p class="small text-secondary px-3 py-3 mb-0 border-top">{{ i18n.t('testPurchasesHint') }}</p>
      </section>
      <details class="card mb-4">
        <summary class="p-3 fw-medium">{{ i18n.t('storeProducts') }} ({{ shown.products.length }})</summary>
        <p class="text-secondary px-3">{{ i18n.t('storeProductsHint') }}</p>
        <div class="table-responsive">
          <table class="table table-stack stack-pairs align-middle mb-0">
            <thead><tr><th scope="col">{{ i18n.t('productId') }}</th><th scope="col">{{ i18n.t('plan') }}</th><th scope="col">{{ i18n.t('productKind') }}</th><th scope="col">{{ i18n.t('price') }}</th></tr></thead>
            <tbody>
              @for (it of shown.products; track it.id) {
                <tr>
                  <td><code dir="ltr">{{ it.id }}</code></td>
                  <td [attr.data-label]="i18n.t('plan')">{{ i18n.t('plan.' + it.plan | textKey) }}@if (it.from) { <div class="small text-secondary">{{ i18n.t('insteadOf') }} {{ i18n.t('plan.' + it.from | textKey) }}</div> }</td>
                  <td [attr.data-label]="i18n.t('productKind')">{{ i18n.t('productKind.' + it.period | textKey) }}</td>
                  <td class="text-nowrap" [attr.data-label]="i18n.t('price')">{{ i18n.number(it.price) }} {{ i18n.t('egp') }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </details>
    } @else {
      <div class="card mb-4"><app-load-state [error]="settings.error()" (retry)="settings.reload()" /></div>
    }

    <dialog #box aria-labelledby="store-title">
      <form (ngSubmit)="save()" novalidate autocomplete="off">
        <div class="vstack gap-3 p-4">
          @if (store(); as open) {
            <div>
              <h2 id="store-title" class="h5 mb-1">{{ i18n.t('store.' + open.type | textKey) }}</h2>
              <div class="form-text mt-0">{{ i18n.t('storeHint.' + open.type | textKey) }}</div>
            </div>
            @for (field of open.fields; track field.name) {
              <div>
                <label class="form-label" [for]="'store-' + field.name">{{ i18n.t('storeField.' + field.name | textKey) }}</label>
                @if (field.isFile) {
                  <input [id]="'store-' + field.name" type="file" class="form-control" [class.is-invalid]="invalid()['settings.' + field.name]" [accept]="open.type === 'APP_STORE' ? '.p8' : '.json'" (change)="readFile(field.name, $event)" />
                } @else {
                  <input [id]="'store-' + field.name" [name]="field.name" class="form-control" [class.is-invalid]="invalid()['settings.' + field.name]" [ngModel]="values()[field.name] ?? ''" (ngModelChange)="setValue(field.name, $event)" dir="ltr" autocomplete="off" spellcheck="false" />
                }
                @if (invalid()['settings.' + field.name]; as text) { <div class="invalid-feedback">{{ text }}</div> }
                @else if (field.secret && open.ready) { <div class="form-text">{{ i18n.t('fileKept') }}</div> }
              </div>
            }
            <div>
              <label class="form-label" for="store-address">{{ i18n.t('notificationUrl') }}</label>
              @if (open.notificationUrl) { <input id="store-address" class="form-control" [value]="open.notificationUrl" readonly dir="ltr" (focus)="select($event)" /> }
              @else { <div id="store-address" class="text-danger">{{ i18n.t('cannotReceiveStores') }}</div> }
              <div class="form-text">{{ i18n.t('notificationHint.' + open.type | textKey) }}</div>
            </div>
          }
          @if (error()) { <div class="alert alert-danger mb-0" role="alert">{{ error() }}</div> }
        </div>
        <div class="dialog-footer">
          <button type="button" class="btn btn-outline-secondary" (click)="box.close()">{{ i18n.t('cancel') }}</button>
          <button class="btn btn-primary" [disabled]="busy()">{{ i18n.t('save') }}</button>
        </div>
      </form>
    </dialog>
  `,
})
export class StoreSettingsPart {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  readonly mayChange = input.required<boolean>();

  protected readonly settings = rxResource({ stream: () => this.api.storeSettings() });
  /** The store in the open dialog. */
  protected readonly store = signal<StoreAccount | null>(null);
  protected readonly values = signal<Record<string, string>>({});
  protected readonly error = signal('');
  protected readonly invalid = signal<Record<string, string>>({});
  protected readonly busy = signal(false);

  protected failedLast(store: StoreAccount): boolean {
    return !!store.lastFailedAt && (!store.lastUsedAt || store.lastFailedAt > store.lastUsedAt);
  }

  protected edit(store: StoreAccount): void {
    // Nulls first, so that a file chosen before does not stay in the field.
    this.store.set(null);
    this.error.set('');
    this.invalid.set({});
    this.values.set({ ...store.settings });
    setTimeout(() => this.store.set(store));
    this.box().nativeElement.showModal();
  }

  protected setValue(field: string, value: string): void {
    this.values.update((values) => ({ ...values, [field]: value }));
  }

  protected async readFile(field: string, event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    // Keys are small. Anything else was chosen by mistake.
    this.setValue(field, file ? (file.size > 10_000 ? 'x' : await file.text()) : '');
  }

  protected select(event: Event): void {
    (event.target as HTMLInputElement).select();
  }

  protected async save(): Promise<void> {
    const store = this.store();
    if (!store || this.busy()) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.updateStore(store.type, { settings: Object.fromEntries(store.fields.map((field) => [field.name, this.values()[field.name] ?? ''])) }));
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

  protected setActive(store: StoreAccount, event: Event): Promise<void> {
    return this.run(() => firstValueFrom(this.api.setStoreActive(store.type, (event.target as HTMLInputElement).checked)));
  }

  protected setTests(store: StoreAccount, event: Event): Promise<void> {
    return this.run(() => firstValueFrom(this.api.updateStore(store.type, { allowsTests: (event.target as HTMLInputElement).checked })));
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
