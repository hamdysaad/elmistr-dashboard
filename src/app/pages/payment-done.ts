import { Component, inject } from '@angular/core';
import { I18n } from '../core/i18n';

/** The app closes the browser when it gets here. Whether it was paid is only known by the app, which asks the server. */
@Component({
  selector: 'app-payment-done',
  template: `
    <main class="vstack align-items-center justify-content-center text-center p-4 min-vh-100">
      <i class="bi bi-phone fs-1 text-primary" aria-hidden="true"></i>
      <h1 class="h4 mt-3">{{ i18n.t('paymentDone') }}</h1>
      <p class="text-secondary mb-0">{{ i18n.t('paymentDoneHint') }}</p>
    </main>
  `,
})
export class PaymentDonePage {
  protected readonly i18n = inject(I18n);
}
