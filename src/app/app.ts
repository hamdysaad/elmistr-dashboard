import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toast } from './core/toast';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <router-outlet />
    <div class="toast-area" aria-live="polite">
      @if (toast.message(); as message) {
        <div class="app-toast" [class.app-toast-error]="message.error">
          <i class="bi" [class.bi-check-circle]="!message.error" [class.bi-exclamation-circle]="message.error" aria-hidden="true"></i>
          {{ message.text }}
        </div>
      }
    </div>
  `,
})
export class App {
  protected readonly toast = inject(Toast);
}
