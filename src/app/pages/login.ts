import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="login">
      <div class="login-brand"><img src="logo.png" alt="" width="360" height="215" /></div>
      <main>
        <form class="vstack gap-3" (ngSubmit)="submit()">
          <img class="d-lg-none align-self-center" src="logo.png" alt="" width="120" height="72" />
          <h1 class="h3 mb-2">{{ i18n.t('appName') }}</h1>
          <div>
            <label class="form-label" for="identifier">{{ i18n.t('identifier') }}</label>
            <input id="identifier" name="identifier" class="form-control form-control-lg" [(ngModel)]="identifier" autocomplete="username" dir="auto" required />
          </div>
          <div>
            <label class="form-label" for="password">{{ i18n.t('password') }}</label>
            <input id="password" name="password" type="password" class="form-control form-control-lg" [(ngModel)]="password" autocomplete="current-password" required />
          </div>
          @if (error()) {
            <div class="alert alert-danger mb-0" role="alert">{{ error() }}</div>
          }
          <button class="btn btn-primary btn-lg" [disabled]="busy()">
            @if (busy()) { <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span> }
            {{ i18n.t('signIn') }}
          </button>
          <a class="btn btn-link" routerLink="/forgot-password">{{ i18n.t('forgotPassword') }}</a>
          <button type="button" class="btn btn-link" (click)="i18n.toggle()">{{ i18n.language() === 'ar' ? 'English' : 'العربية' }}</button>
        </form>
      </main>
    </div>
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
