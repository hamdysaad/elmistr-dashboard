import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <main class="login">
      <form class="card stack" (ngSubmit)="submit()">
        <img src="logo.png" alt="" width="120" height="72" />
        <h1>{{ i18n.t('appName') }}</h1>
        <label class="field">
          {{ i18n.t('identifier') }}
          <input name="identifier" [(ngModel)]="identifier" autocomplete="username" dir="auto" required />
        </label>
        <label class="field">
          {{ i18n.t('password') }}
          <input name="password" type="password" [(ngModel)]="password" autocomplete="current-password" required />
        </label>
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        <button class="primary" [disabled]="busy()">{{ i18n.t('signIn') }}</button>
        <button type="button" class="link" (click)="i18n.toggle()">{{ i18n.language() === 'ar' ? 'English' : 'العربية' }}</button>
      </form>
    </main>
  `,
})
export class LoginPage {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly errors = inject(ApiErrors);

  protected readonly identifier = signal('');
  protected readonly password = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  protected async submit(): Promise<void> {
    if (this.busy() || !this.identifier() || !this.password()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      if (await this.auth.signIn(this.identifier(), this.password())) await this.router.navigateByUrl(this.auth.homeUrl());
      else this.error.set(this.i18n.t('noAccess'));
    } catch (error) {
      this.error.set(this.errors.read(error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
