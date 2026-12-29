import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { ROLES, RoleName, User, isPrivileged } from '../core/models';
import { changedFields } from '../core/profile';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';

/** Adds a user, or edits one. With [centerId], adds an account for that center. */
@Component({
  selector: 'app-user-dialog',
  imports: [FormsModule, TextKeyPipe],
  template: `
    <dialog #box aria-labelledby="user-dialog-title">
      <form (ngSubmit)="save()" novalidate>
        <div class="vstack gap-3 p-4">
          <h2 id="user-dialog-title" class="h5 mb-0">{{ i18n.t(user() ? 'editUser' : centerId() ? 'addLogin' : 'addUser') }}</h2>
          @if (canEditProfile()) {
            <div class="row g-3">
              <div class="col-6">
                <label class="form-label" for="user-firstName">{{ i18n.t('firstName') }}</label>
                <input id="user-firstName" name="firstName" class="form-control" [class.is-invalid]="fields()['firstName']" [(ngModel)]="firstName" dir="auto" autocomplete="off" />
                @if (fields()['firstName']; as text) { <div class="invalid-feedback">{{ text }}</div> }
              </div>
              <div class="col-6">
                <label class="form-label" for="user-lastName">{{ i18n.t('lastName') }}</label>
                <input id="user-lastName" name="lastName" class="form-control" [class.is-invalid]="fields()['lastName']" [(ngModel)]="lastName" dir="auto" autocomplete="off" />
                @if (fields()['lastName']; as text) { <div class="invalid-feedback">{{ text }}</div> }
              </div>
            </div>
            <div>
              <label class="form-label" for="user-email">{{ i18n.t('email') }}</label>
              <input id="user-email" name="email" type="email" class="form-control" [class.is-invalid]="fields()['email']" [(ngModel)]="email" dir="ltr" autocomplete="off" />
              @if (fields()['email']; as text) { <div class="invalid-feedback">{{ text }}</div> }
            </div>
            <div>
              <label class="form-label" for="user-phone">{{ i18n.t('phone') }}</label>
              <input id="user-phone" name="phone" type="tel" class="form-control" [class.is-invalid]="fields()['phone']" [(ngModel)]="phone" dir="ltr" autocomplete="off" />
              @if (fields()['phone']; as text) { <div class="invalid-feedback">{{ text }}</div> }
              @if (!user()) { <div class="form-text">{{ i18n.t('emailOrPhone') }}</div> }
            </div>
            @if (!user()) {
              <div>
                <label class="form-label" for="user-password">{{ i18n.t('password') }}</label>
                <input id="user-password" name="password" type="password" class="form-control" [class.is-invalid]="fields()['password']" [(ngModel)]="password" autocomplete="new-password" />
                @if (fields()['password']; as text) { <div class="invalid-feedback">{{ text }}</div> }
                @else { <div class="form-text">{{ i18n.t('passwordHint') }}</div> }
              </div>
            }
          }
          @if (canEditRoles()) {
            <fieldset>
              <legend class="form-label fs-6">{{ i18n.t('roles') }}</legend>
              <div class="d-flex flex-wrap gap-2">
                @for (role of grantable(); track role) {
                  <input type="checkbox" class="btn-check" [id]="'role-' + role" [name]="role" [checked]="roles().includes(role)" (change)="toggle(role)" />
                  <label class="btn btn-choice" [attr.for]="'role-' + role">
                    <i class="bi" [class.bi-check-lg]="roles().includes(role)" [class.bi-plus-lg]="!roles().includes(role)" aria-hidden="true"></i>
                    {{ i18n.t('role.' + role | textKey) }}
                  </label>
                }
              </div>
            </fieldset>
          }
          @if (error()) { <div class="alert alert-danger mb-0" role="alert">{{ error() }}</div> }
        </div>
        <div class="dialog-footer">
          <button type="button" class="btn btn-outline-secondary" (click)="box.close()">{{ i18n.t('cancel') }}</button>
          <button class="btn btn-primary" [disabled]="busy()">{{ i18n.t('save') }}</button>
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

  readonly centerId = input<string>();
  readonly saved = output<void>();

  protected readonly user = signal<User | null>(null);
  protected readonly firstName = signal('');
  protected readonly lastName = signal('');
  protected readonly email = signal('');
  protected readonly phone = signal('');
  protected readonly password = signal('');
  protected readonly roles = signal<RoleName[]>([]);
  protected readonly error = signal('');
  protected readonly fields = signal<Record<string, string>>({});
  protected readonly busy = signal(false);

  protected readonly canEditProfile = computed(() => !this.user() || this.auth.can('USER_UPDATE'));
  /** Nobody can change their own roles, and a center account always stays one. */
  protected readonly canEditRoles = computed(() => {
    const user = this.user();
    if (this.centerId() || user?.roles.includes('CENTER')) return false;
    return !user || (this.auth.can('USER_ROLE_ASSIGN') && user.id !== this.auth.user()?.id);
  });
  protected readonly grantable = computed(() => ROLES.filter((role) => role !== 'CENTER').filter((role) => this.auth.isSuperAdmin() || !isPrivileged([role])));

  open(user: User | null): void {
    this.user.set(user);
    this.firstName.set(user?.firstName ?? '');
    this.lastName.set(user?.lastName ?? '');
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
    const centerId = this.centerId();
    const account = {
      firstName: this.firstName(),
      lastName: this.lastName(),
      email: this.email().trim() || null,
      phone: this.phone().trim() || null,
      password: this.password(),
    };
    await firstValueFrom(centerId ? this.api.addCenterAccount(centerId, account) : this.api.createUser({ ...account, roles: this.roles() }));
  }

  private async update(user: User): Promise<void> {
    const changes = changedFields(user, { firstName: this.firstName(), lastName: this.lastName(), email: this.email(), phone: this.phone() });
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
