import { Component, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { PERMISSION_GROUPS, Permission, Role, appliesTo } from '../core/models';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';
import { AuditDetails } from './audit-details';

@Component({
  selector: 'app-roles',
  imports: [AuditDetails, TextKeyPipe],
  template: `
    <h1 class="h3 mb-1">{{ i18n.t('rolesAndPermissions') }}</h1>
    <p class="text-secondary mb-4">{{ i18n.t(auth.can('ROLE_UPDATE') ? 'permissionsHint' : 'readOnly') }}</p>

    <div class="card">
      @if (loaded.error(); as error) {
        <div class="empty" role="alert">
          <i class="bi bi-wifi-off" aria-hidden="true"></i>
          <p class="text-danger mb-0">{{ errors.read(error).message }}</p>
          <button class="btn btn-outline-secondary" (click)="loaded.reload()">{{ i18n.t('retry') }}</button>
        </div>
      } @else if (!loaded.hasValue()) {
        <div class="empty"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">{{ i18n.t('loading') }}</span></div></div>
      } @else {
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0 matrix">
            <thead>
              <tr>
                <th scope="col">{{ i18n.t('permission') }}</th>
                @for (role of roles(); track role.name) {
                  <th scope="col">{{ i18n.t('role.' + role.name | textKey) }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (group of groups; track group.name) {
              <tr class="group"><th scope="rowgroup" [attr.colspan]="roles().length + 1">{{ i18n.t(group.name) }}</th></tr>
              @for (permission of group.permissions; track permission) {
                <tr>
                  <th scope="row">{{ i18n.t('permission.' + permission | textKey) }}</th>
                  @for (role of roles(); track role.name) {
                    <td>
                      @if (appliesTo(permission, role.name)) {
                      <div class="form-switch">
                        <input
                          type="checkbox"
                          class="form-check-input"
                          [checked]="role.permissions.includes(permission)"
                          [disabled]="!editable(role) || saving()"
                          [attr.aria-label]="i18n.t('role.' + role.name | textKey) + ': ' + i18n.t('permission.' + permission | textKey)"
                          (change)="toggle(role, permission)"
                        />
                      </div>
                      } @else { <span class="text-secondary" aria-hidden="true">–</span> }
                    </td>
                  }
                </tr>
              }
              }
            </tbody>
            @if (auth.can('AUDIT_READ')) {
              <tfoot>
                <tr>
                  <th scope="row">{{ i18n.t('lastChanged') }}</th>
                  @for (role of roles(); track role.name) { <td><app-audit-details kind="ROLE" [id]="role.id" [version]="loaded.value()" [changeOnly]="true" /></td> }
                </tr>
              </tfoot>
            }
          </table>
        </div>
        @if (auth.can('ROLE_UPDATE')) {
          <div class="dialog-footer">
            <button class="btn btn-outline-secondary" [disabled]="changed().length === 0 || saving()" (click)="loaded.reload()">{{ i18n.t('cancel') }}</button>
            <button class="btn btn-primary" [disabled]="changed().length === 0 || saving()" (click)="save()">{{ i18n.t('save') }}</button>
          </div>
        }
      }
    </div>
  `,
})
export class RolesPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  protected readonly errors = inject(ApiErrors);
  private readonly api = inject(Api);
  private readonly toast = inject(Toast);

  protected readonly groups = PERMISSION_GROUPS;
  protected readonly appliesTo = appliesTo;
  protected readonly loaded = rxResource({ stream: () => this.api.roles() });
  /** What is ticked on screen, starting from what was loaded. */
  protected readonly roles = linkedSignal<Role[]>(() => (this.loaded.hasValue() ? this.loaded.value() : []));
  protected readonly saving = signal(false);

  protected editable(role: Role): boolean {
    return role.name !== 'SUPER_ADMIN' && this.auth.can('ROLE_UPDATE');
  }

  protected toggle(role: Role, permission: Permission): void {
    const permissions = role.permissions.includes(permission)
      ? role.permissions.filter((it) => it !== permission)
      : [...role.permissions, permission];
    this.roles.update((roles) => roles.map((it) => (it.name === role.name ? { ...it, permissions } : it)));
  }

  protected changed(): Role[] {
    if (!this.loaded.hasValue()) return [];
    const key = (role?: Role) => [...(role?.permissions ?? [])].sort().join();
    const before = this.loaded.value();
    return this.roles().filter((role) => key(role) !== key(before.find((it) => it.name === role.name)));
  }

  protected async save(): Promise<void> {
    this.saving.set(true);
    try {
      for (const role of this.changed()) {
        const updated = await firstValueFrom(this.api.updatePermissions(role.name, role.permissions));
        // Recorded one by one, so a later failure leaves only the unsaved roles marked as changed.
        const edited = this.roles();
        this.loaded.set(this.loaded.value()!.map((it) => (it.name === updated.name ? updated : it)));
        this.roles.set(edited);
      }
      this.toast.show(this.i18n.t('saved'));
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      this.saving.set(false);
    }
  }
}
