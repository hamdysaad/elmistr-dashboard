import { Component, ElementRef, computed, inject, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { ROLES, RoleName, User, isPrivileged } from '../core/models';
import { changedFields } from '../core/profile';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';

/** Adds a user, or edits one. */
@Component({
  selector: 'app-user-dialog',
  imports: [FormsModule, TextKeyPipe],
  template: `
    <dialog #box aria-labelledby="user-dialog-title">
      <form class="stack" (ngSubmit)="save()" novalidate>
        <h2 id="user-dialog-title">{{ i18n.t(user() ? 'editUser' : 'addUser') }}</h2>
        @if (canEditProfile()) {
          <label class="field">
            {{ i18n.t('name') }}
            <input name="fullName" [(ngModel)]="fullName" dir="auto" autocomplete="off" />
            @if (fields()['fullName']; as text) { <span class="error">{{ text }}</span> }
          </label>
          <label class="field">
            {{ i18n.t('email') }}
            <input name="email" type="email" [(ngModel)]="email" dir="ltr" autocomplete="off" />
            @if (fields()['email']; as text) { <span class="error">{{ text }}</span> }
          </label>
          <label class="field">
            {{ i18n.t('phone') }}
            <input name="phone" type="tel" [(ngModel)]="phone" dir="ltr" autocomplete="off" />
            @if (fields()['phone']; as text) { <span class="error">{{ text }}</span> }
          </label>
          @if (!user()) {
            <p class="muted">{{ i18n.t('emailOrPhone') }}</p>
            <label class="field">
              {{ i18n.t('password') }}
              <input name="password" type="password" [(ngModel)]="password" autocomplete="new-password" />
              <span class="muted">{{ i18n.t('passwordHint') }}</span>
              @if (fields()['password']; as text) { <span class="error">{{ text }}</span> }
            </label>
          }
        }
        @if (canEditRoles()) {
          <fieldset>
            <legend>{{ i18n.t('roles') }}</legend>
            @for (role of grantable(); track role) {
              <label class="check">
                <input type="checkbox" [name]="role" [checked]="roles().includes(role)" (change)="toggle(role)" />
                {{ i18n.t('role.' + role | textKey) }}
              </label>
            }
          </fieldset>
        }
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <div class="buttons">
          <button type="button" (click)="box.close()">{{ i18n.t('cancel') }}</button>
          <button class="primary" [disabled]="busy()">{{ i18n.t('save') }}</button>
        </div>
      </form>
    </dialog>
  `,
})
export class UserDialog {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');

  readonly saved = output<void>();

  protected readonly user = signal<User | null>(null);
  protected readonly fullName = signal('');
  protected readonly email = signal('');
  protected readonly phone = signal('');
  protected readonly password = signal('');
  protected readonly roles = signal<RoleName[]>([]);
  protected readonly error = signal('');
  protected readonly fields = signal<Record<string, string>>({});
  protected readonly busy = signal(false);

  protected readonly canEditProfile = computed(() => !this.user() || this.auth.can('USER_UPDATE'));
  /** Nobody can change their own roles. */
  protected readonly canEditRoles = computed(() => {
    const user = this.user();
    return !user || (this.auth.can('USER_ROLE_ASSIGN') && user.id !== this.auth.user()?.id);
  });
  protected readonly grantable = computed(() => ROLES.filter((role) => this.auth.isSuperAdmin() || !isPrivileged([role])));

  open(user: User | null): void {
    this.user.set(user);
    this.fullName.set(user?.fullName ?? '');
    this.email.set(user?.email ?? '');
    this.phone.set(user?.phone ?? '');
    this.password.set('');
    this.roles.set(user?.roles ?? []);
    this.error.set('');
    this.fields.set({});
    this.box().nativeElement.showModal();
  }

  protected toggle(role: RoleName): void {
    this.roles.update((roles) => (roles.includes(role) ? roles.filter((it) => it !== role) : [...roles, role]));
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.error.set('');
    this.fields.set({});
    if (this.canEditRoles() && this.roles().length === 0) {
      this.error.set(this.i18n.t('chooseRole'));
      return;
    }
    this.busy.set(true);
    try {
      const user = this.user();
      if (user) await this.update(user);
      else await this.create();
      this.toast.show(this.i18n.t('saved'));
      this.box().nativeElement.close();
      this.saved.emit();
    } catch (error) {
      const { message, fields } = this.errors.read(error);
      this.error.set(message);
      this.fields.set(fields);
    } finally {
      this.busy.set(false);
    }
  }

  private async create(): Promise<void> {
    await firstValueFrom(
      this.api.createUser({
        fullName: this.fullName(),
        email: this.email().trim() || null,
        phone: this.phone().trim() || null,
        password: this.password(),
        roles: this.roles(),
      }),
    );
  }

  private async update(user: User): Promise<void> {
    const changes = changedFields(user, { fullName: this.fullName(), email: this.email(), phone: this.phone() });
    if (this.canEditProfile() && Object.keys(changes).length > 0) {
      const updated = await firstValueFrom(this.api.updateUser(user.id, changes));
      // If changing the roles fails next, trying again must not repeat this part.
      this.user.set(updated);
      if (updated.id === this.auth.user()?.id) this.auth.user.set(updated);
      this.saved.emit();
    }
    const rolesChanged = [...this.roles()].sort().join() !== [...user.roles].sort().join();
    if (this.canEditRoles() && rolesChanged) await firstValueFrom(this.api.updateRoles(user.id, this.roles()));
  }
}
