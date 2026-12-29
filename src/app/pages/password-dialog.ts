import { Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { I18n } from '../core/i18n';
import { User } from '../core/models';
import { Toast } from '../core/toast';

/** Gives an account of a center a new password. */
@Component({
  selector: 'app-password-dialog',
  imports: [FormsModule],
  template: `
    <dialog #box aria-labelledby="password-dialog-title">
      <form (ngSubmit)="save()" novalidate>
        <div class="vstack gap-3 p-4">
          <h2 id="password-dialog-title" class="h5 mb-0">{{ i18n.t('resetPassword') }}</h2>
          <p class="mb-0"><bdi class="fw-medium">{{ account()?.fullName }}</bdi><span class="d-block text-secondary">{{ i18n.t('resetPasswordHint') }}</span></p>
          <div>
            <label class="form-label" for="reset-password">{{ i18n.t('newPassword') }}</label>
            <!-- Shown while typing, because the admin has to pass it on. -->
            <input id="reset-password" name="password" type="text" class="form-control" [class.is-invalid]="error()" [(ngModel)]="password" dir="ltr" autocomplete="off" spellcheck="false" />
            @if (error(); as text) { <div class="invalid-feedback" role="alert">{{ text }}</div> }
            @else { <div class="form-text">{{ i18n.t('passwordHint') }}</div> }
          </div>
        </div>
        <div class="dialog-footer">
          <button type="button" class="btn btn-outline-secondary" (click)="box.close()">{{ i18n.t('cancel') }}</button>
          <button class="btn btn-primary" [disabled]="busy() || !password()">{{ i18n.t('save') }}</button>
        </div>
      </form>
    </dialog>
  `,
})
export class PasswordDialog {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  readonly centerId = input.required<string>();

  protected readonly account = signal<User | null>(null);
  protected readonly password = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  open(account: User): void {
    this.account.set(account);
    this.password.set('');
    this.error.set('');
    this.box().nativeElement.showModal();
  }

  protected async save(): Promise<void> {
    const account = this.account();
    if (!account || this.busy() || !this.password()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.api.resetCenterAccountPassword(this.centerId(), account.id, this.password()));
      this.box().nativeElement.close();
      this.password.set('');
      this.toast.show(this.i18n.t('saved'));
    } catch (error) {
      const { message, fields } = this.errors.read(error);
      this.error.set(fields['password'] ?? message);
    } finally {
      this.busy.set(false);
    }
  }
}
