import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { changedFields } from '../core/profile';
import { Toast } from '../core/toast';

@Component({
  selector: 'app-account',
  imports: [FormsModule],
  template: `
    <h1 class="h3 mb-4">{{ i18n.t('myAccount') }}</h1>
    <div class="row g-4 align-items-start">
      <div class="col-xl-6">
        <form class="card vstack gap-3 p-4" (ngSubmit)="saveProfile()" novalidate>
          <h2 class="h5 mb-0">{{ i18n.t('profile') }}</h2>
          <div>
            <label class="form-label" for="fullName">{{ i18n.t('name') }}</label>
            <input id="fullName" name="fullName" class="form-control" [class.is-invalid]="fields()['fullName']" [(ngModel)]="fullName" dir="auto" autocomplete="name" />
            @if (fields()['fullName']; as text) { <div class="invalid-feedback">{{ text }}</div> }
          </div>
          <div>
            <label class="form-label" for="email">{{ i18n.t('email') }}</label>
            <input id="email" name="email" type="email" class="form-control" [class.is-invalid]="fields()['email']" [(ngModel)]="email" dir="ltr" autocomplete="email" />
            @if (fields()['email']; as text) { <div class="invalid-feedback">{{ text }}</div> }
          </div>
          <div>
            <label class="form-label" for="phone">{{ i18n.t('phone') }}</label>
            <input id="phone" name="phone" type="tel" class="form-control" [(ngModel)]="phone" dir="ltr" autocomplete="tel" />
          </div>
          @if (profileError()) { <div class="alert alert-danger mb-0" role="alert">{{ profileError() }}</div> }
          <button class="btn btn-primary align-self-end" [disabled]="busy()">{{ i18n.t('save') }}</button>
        </form>
      </div>
      <div class="col-xl-6">
        <form class="card vstack gap-3 p-4" (ngSubmit)="savePassword()" novalidate>
          <h2 class="h5 mb-0">{{ i18n.t(hasPassword ? 'changePassword' : 'setPassword') }}</h2>
          @if (hasPassword) {
            <div>
              <label class="form-label" for="current">{{ i18n.t('currentPassword') }}</label>
              <input id="current" name="current" type="password" class="form-control" [(ngModel)]="currentPassword" autocomplete="current-password" />
            </div>
          }
          <div>
            <label class="form-label" for="new">{{ i18n.t('newPassword') }}</label>
            <input id="new" name="new" type="password" class="form-control" [class.is-invalid]="fields()['newPassword']" [(ngModel)]="newPassword" autocomplete="new-password" />
            @if (fields()['newPassword']; as text) { <div class="invalid-feedback">{{ text }}</div> }
            <div class="form-text">{{ i18n.t('passwordNote') }}</div>
          </div>
          @if (passwordError()) { <div class="alert alert-danger mb-0" role="alert">{{ passwordError() }}</div> }
          <button class="btn btn-primary align-self-end" [disabled]="busy() || !newPassword()">{{ i18n.t('save') }}</button>
        </form>
      </div>
    </div>
  `,
})
export class AccountPage {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);

  protected readonly hasPassword = this.auth.user()?.hasPassword ?? true;
  protected readonly fullName = signal(this.auth.user()?.fullName ?? '');
  protected readonly email = signal(this.auth.user()?.email ?? '');
  protected readonly phone = signal(this.auth.user()?.phone ?? '');
  protected readonly currentPassword = signal('');
  protected readonly newPassword = signal('');
  protected readonly profileError = signal('');
  protected readonly passwordError = signal('');
  protected readonly fields = signal<Record<string, string>>({});
  protected readonly busy = signal(false);

  protected async saveProfile(): Promise<void> {
    const user = this.auth.user();
    if (!user) return;
    await this.run(this.profileError, async () => {
      const changes = changedFields(user, { fullName: this.fullName(), email: this.email(), phone: this.phone() });
      const updated = await firstValueFrom(this.api.updateMe(changes));
      this.auth.user.set(updated);
      this.phone.set(updated.phone ?? '');
      this.toast.show(this.i18n.t('saved'));
    });
  }

  protected async savePassword(): Promise<void> {
    await this.run(this.passwordError, async () => {
      await firstValueFrom(this.api.changePassword(this.hasPassword ? this.currentPassword() : null, this.newPassword()));
      this.auth.signOut();
      this.toast.show(this.i18n.t('passwordChanged'));
    });
  }

  private async run(target: { set(text: string): void }, action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.profileError.set('');
    this.passwordError.set('');
    this.fields.set({});
    try {
      await action();
    } catch (error) {
      const { message, fields } = this.errors.read(error);
      target.set(message);
      this.fields.set(fields);
    } finally {
      this.busy.set(false);
    }
  }
}
