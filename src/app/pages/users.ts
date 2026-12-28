import { Component, DestroyRef, ElementRef, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { Avatar } from '../core/avatar';
import { I18n } from '../core/i18n';
import { Page, ROLES, STATUSES, User, UserStatus, isPrivileged } from '../core/models';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';
import { UserDialog } from './user-dialog';

/** The filters live in the URL, so they survive a reload and can be linked to. */
@Component({ selector: 'app-users', imports: [Avatar, TextKeyPipe, UserDialog], templateUrl: './users.html' })
export class UsersPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  protected readonly errors = inject(ApiErrors);
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);

  readonly q = input<string>();
  readonly role = input<string>();
  readonly status = input<string>();
  readonly page = input<string>();

  protected readonly roles = ROLES;
  protected readonly statuses = STATUSES;
  protected readonly dialog = viewChild.required(UserDialog);
  private readonly confirm = viewChild.required<ElementRef<HTMLDialogElement>>('confirm');
  protected readonly suspending = signal<User | null>(null);
  protected readonly busy = signal(false);
  protected readonly pageNumber = computed(() => Math.max(0, Math.trunc(Number(this.page())) || 0));
  private searchTimer?: ReturnType<typeof setTimeout>;

  protected readonly users = rxResource({
    params: () => ({
      search: this.q() ?? '',
      role: this.role() ?? '',
      status: this.status() ?? '',
      page: this.pageNumber(),
    }),
    stream: ({ params }) => this.api.users(params),
  });

  /** Keeps the current rows on screen while the next ones load, so the table does not flicker. */
  protected readonly shown = linkedSignal<Page<User> | undefined, Page<User> | undefined>({
    source: () => (this.users.hasValue() ? this.users.value() : undefined),
    computation: (loaded, previous) => loaded ?? previous?.value,
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.searchTimer));
  }

  protected selected(event: Event): string | null {
    return (event.target as HTMLSelectElement).value || null;
  }

  protected searchLater(event: Event): void {
    const q = (event.target as HTMLInputElement).value.trim() || null;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.filter({ q }), 300);
  }

  protected filter(changes: Partial<Record<'q' | 'role' | 'status', string | null>>): void {
    void this.router.navigate(['/users'], { queryParams: { ...changes, page: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected goTo(page: number): void {
    void this.router.navigate(['/users'], { queryParams: { page: page || null }, queryParamsHandling: 'merge' });
  }

  protected isMe(user: User): boolean {
    return user.id === this.auth.user()?.id;
  }

  /** The backend enforces the same rules. This only avoids showing buttons that would fail. */
  private canManage(user: User): boolean {
    return this.auth.isSuperAdmin() || !isPrivileged(user.roles);
  }

  protected canEdit(user: User): boolean {
    if (this.isMe(user)) return this.auth.can('USER_UPDATE');
    return this.canManage(user) && (this.auth.can('USER_UPDATE') || this.auth.can('USER_ROLE_ASSIGN'));
  }

  protected canChangeStatus(user: User): boolean {
    return !this.isMe(user) && this.canManage(user) && this.auth.can('USER_STATUS_UPDATE');
  }

  protected askToSuspend(user: User): void {
    this.suspending.set(user);
    this.confirm().nativeElement.showModal();
  }

  protected async suspend(): Promise<void> {
    const user = this.suspending();
    if (user) await this.setStatus(user, 'SUSPENDED');
    this.confirm().nativeElement.close();
  }

  protected async setStatus(user: User, status: UserStatus): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.updateStatus(user.id, status));
      this.toast.show(this.i18n.t('saved'));
      this.users.reload();
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      this.busy.set(false);
    }
  }
}
