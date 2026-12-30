import { Component, DestroyRef, ElementRef, afterRenderEffect, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { I18n } from '../core/i18n';
import { OtpChannel } from '../core/models';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';

/** The server sends one code a minute, and does not say when it skipped one. */
const RESEND_DELAY = 60_000;

/** Three steps on one page: which account, the code, the new password. */
@Component({
  selector: 'app-forgot-password',
  imports: [FormsModule, RouterLink, TextKeyPipe],
  template: `
    <div class="login">
      <div class="login-brand"><img src="logo.png" alt="" width="360" height="215" /></div>
      <main>
        <form class="vstack gap-3" (ngSubmit)="submit()">
          <img class="d-lg-none align-self-center" src="logo.png" alt="" width="120" height="72" />
          <h1 class="h3 mb-0">{{ i18n.t(step() === 'password' ? 'chooseNewPassword' : 'forgotTitle') }}</h1>
          @switch (step()) {
            @case ('account') {
              <p class="text-secondary mb-0">{{ i18n.t('forgotHint') }}</p>
              <div>
                <label class="form-label" for="identifier">{{ i18n.t('identifier') }}</label>
                <input #first id="identifier" name="identifier" class="form-control form-control-lg" [(ngModel)]="identifier" autocomplete="username" dir="auto" required />
              </div>
            }
            @case ('code') {
              <p class="text-secondary mb-0" role="status">{{ notice() }}</p>
              <div>
                <label class="form-label" for="code">{{ i18n.t('resetCode') }}</label>
                <input #first id="code" name="code" class="form-control form-control-lg reset-code" [(ngModel)]="code" inputmode="numeric" autocomplete="one-time-code" maxlength="12" dir="ltr" required />
              </div>
              @if (channels().length) {
                <div>
                  <p class="text-secondary small mb-2">{{ i18n.t('resendHint') }}</p>
                  <div class="d-flex flex-wrap gap-2">
                    @for (channel of channels(); track channel) {
                      <button type="button" class="btn btn-sm btn-outline-secondary" [disabled]="busy() || waiting()" (click)="resend(channel)">{{ i18n.t('channel.' + channel | textKey) }}</button>
                    }
                  </div>
                </div>
              }
            }
            @case ('password') {
              <div>
                <label class="form-label" for="password">{{ i18n.t('newPassword') }}</label>
                <input #first id="password" name="password" type="password" class="form-control form-control-lg" [class.is-invalid]="passwordError()" [(ngModel)]="password" autocomplete="new-password" aria-describedby="password-help" required />
                @if (passwordError(); as text) { <div id="password-help" class="invalid-feedback">{{ text }}</div> }
                @else { <div id="password-help" class="form-text">{{ i18n.t('newPasswordHint') }}</div> }
              </div>
            }
          }
          @if (error()) {
            <div class="alert alert-danger mb-0" role="alert">{{ error() }}</div>
          }
          <button class="btn btn-primary btn-lg" [disabled]="busy()">
            @if (busy()) { <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span> }
            {{ i18n.t(step() === 'account' ? 'sendCode' : step() === 'code' ? 'continue' : 'save') }}
          </button>
          @if (step() !== 'account') {
            <button type="button" class="btn btn-link" [disabled]="busy()" (click)="restart()">{{ i18n.t('newCode') }}</button>
          }
          <a class="btn btn-link" routerLink="/login">{{ i18n.t('backToSignIn') }}</a>
        </form>
      </main>
    </div>
  `,
})
export class ForgotPasswordPage {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);
  private readonly first = viewChild<ElementRef<HTMLInputElement>>('first');
  private resetToken = '';

  protected readonly step = signal<'account' | 'code' | 'password'>('account');
  protected readonly identifier = signal('');
  protected readonly code = signal('');
  protected readonly password = signal('');
  protected readonly notice = signal('');
  protected readonly error = signal('');
  protected readonly passwordError = signal('');
  protected readonly busy = signal(false);
  /** The ways to send the code again. */
  protected readonly channels = signal<OtpChannel[]>([]);
  /** Too soon for another code. */
  protected readonly waiting = signal(false);
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    // Each step replaces the field, so focus has to follow it.
    afterRenderEffect(() => this.first()?.nativeElement.focus());
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected restart(): void {
    this.code.set('');
    this.password.set('');
    this.error.set('');
    this.passwordError.set('');
    this.step.set('account');
  }

  protected submit(): Promise<void> {
    const value = { account: this.identifier, code: this.code, password: this.password }[this.step()]();
    return value.trim() ? this.run(() => this.send()) : Promise.resolve();
  }

  protected resend(channel: OtpChannel): Promise<void> {
    return this.run(async () => {
      await this.requestCode(channel);
      this.code.set('');
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.passwordError.set('');
    try {
      await action();
    } catch (error) {
      const { message, fields } = this.errors.read(error);
      if (fields['newPassword']) this.passwordError.set(fields['newPassword']);
      else this.error.set(message);
    } finally {
      this.busy.set(false);
    }
  }

  private async requestCode(channel?: OtpChannel): Promise<void> {
    this.notice.set(await firstValueFrom(this.api.forgotPassword(this.identifier().trim(), channel)));
    this.waiting.set(true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.waiting.set(false), RESEND_DELAY);
  }

  private async send(): Promise<void> {
    switch (this.step()) {
      case 'account':
        await this.requestCode();
        this.step.set('code');
        // Without them the code still works, so a failure is not shown.
        this.channels.set(await firstValueFrom(this.api.resetChannels()).catch(() => []));
        break;
      case 'code':
        this.resetToken = (await firstValueFrom(this.api.verifyResetCode(this.identifier().trim(), this.code()))).resetToken;
        this.step.set('password');
        break;
      case 'password':
        await firstValueFrom(this.api.resetPassword(this.resetToken, this.password()));
        this.toast.show(this.i18n.t('passwordChanged'));
        await this.router.navigateByUrl('/login');
    }
  }
}
