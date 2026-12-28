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
    <header class="page-header"><h1>{{ i18n.t('myAccount') }}</h1></header>
    <div class="columns">
      <form class="card stack" (ngSubmit)="saveProfile()" novalidate>
        <h2>{{ i18n.t('profile') }}</h2>
        <label class="field">
          {{ i18n.t('name') }}
          <input name="fullName" [(ngModel)]="fullName" dir="auto" autocomplete="name" />
          @if (fields()['fullName']; as text) { <span class="error">{{ text }}</span> }
        </label>
        <label class="field">
          {{ i18n.t('email') }}
          <input name="email" type="email" [(ngModel)]="email" dir="ltr" autocomplete="email" />
          @if (fields()['email']; as text) { <span class="error">{{ text }}</span> }
        </label>
        <label class="field">
          {{ i18n.t('phone') }}
          <input name="phone" type="tel" [(ngModel)]="phone" dir="ltr" autocomplete="tel" />
        </label>
        @if (profileError()) { <p class="error" role="alert">{{ profileError() }}</p> }
        <div class="buttons"><button class="primary" [disabled]="busy()">{{ i18n.t('save') }}</button></div>
      </form>

      <form class="card stack" (ngSubmit)="savePassword()" novalidate>
        <h2>{{ i18n.t(hasPassword ? 'changePassword' : 'setPassword') }}</h2>
        @if (hasPassword) {
          <label class="field">
            {{ i18n.t('currentPassword') }}
            <input name="current" type="password" [(ngModel)]="currentPassword" autocomplete="current-password" />
          </label>
        }
        <label class="field">
          {{ i18n.t('newPassword') }}
          <input name="new" type="password" [(ngModel)]="newPassword" autocomplete="new-password" />
          @if (fields()['newPassword']; as text) { <span class="error">{{ text }}</span> }
        </label>
        <p class="muted">{{ i18n.t('passwordNote') }}</p>
        @if (passwordError()) { <p class="error" role="alert">{{ passwordError() }}</p> }
        <div class="buttons"><button class="primary" [disabled]="busy() || !newPassword()">{{ i18n.t('save') }}</button></div>
      </form>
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
