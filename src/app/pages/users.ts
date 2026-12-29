import { Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { Avatar } from '../core/avatar';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { ROLES, STATUSES, User, UserStatus } from '../core/models';
import { Pager } from '../core/pager';
import { SortHeader } from '../core/sort-header';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';
import { UserDialog } from './user-dialog';

@Component({
  selector: 'app-users',
  imports: [Avatar, LoadState, Pager, RouterLink, SortHeader, TextKeyPipe, UserDialog],
  templateUrl: './users.html',
})
export class UsersPage extends ListPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly errors = inject(ApiErrors);
  private readonly api = inject(Api);
  private readonly toast = inject(Toast);

  readonly role = input<string>();
  readonly status = input<string>();
  /** Set to list only teachers who sent their documents. */
  readonly awaiting = input<string>();

  protected readonly roles = ROLES;
  protected readonly statuses = STATUSES;
  protected readonly dialog = viewChild.required(UserDialog);
  private readonly confirm = viewChild.required<ElementRef<HTMLDialogElement>>('confirm');
  protected readonly suspending = signal<User | null>(null);
  protected readonly busy = signal(false);

  protected readonly users = rxResource({
    params: () => ({
      search: this.q() ?? '',
      role: this.role() ?? '',
      status: this.status() ?? '',
      awaitingReview: !!this.awaiting(),
      sort: this.sort() ?? '',
      page: this.pageNumber(),
      size: this.size(),
    }),
    stream: ({ params }) => this.api.users(params),
  });
  protected readonly shown = this.keepRows(this.users);

  protected selected(event: Event): string | null {
    return (event.target as HTMLSelectElement).value || null;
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
