import { Component, inject, input, output } from '@angular/core';
import { ApiErrors } from './api';
import { I18n } from './i18n';

/** Shown in place of content that is loading or could not be loaded. */
@Component({
  selector: 'app-load-state',
  template: `
    @if (error(); as error) {
      <div class="empty" role="alert">
        <i class="bi bi-wifi-off" aria-hidden="true"></i>
        <p class="text-danger mb-0">{{ errors.read(error).message }}</p>
        <button class="btn btn-outline-secondary" (click)="retry.emit()">{{ i18n.t('retry') }}</button>
      </div>
    } @else {
      <div class="empty"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">{{ i18n.t('loading') }}</span></div></div>
    }
  `,
})
export class LoadState {
  protected readonly i18n = inject(I18n);
  protected readonly errors = inject(ApiErrors);
  readonly error = input<unknown>();
  readonly retry = output<void>();
}
