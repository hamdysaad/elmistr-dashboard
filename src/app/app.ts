import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toast } from './core/toast';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <router-outlet />
    <div aria-live="polite">
      @if (toast.message(); as message) {
        <p class="toast" [class.toast-error]="message.error">{{ message.text }}</p>
      }
    </div>
  `,
})
export class App {
  protected readonly toast = inject(Toast);
}
