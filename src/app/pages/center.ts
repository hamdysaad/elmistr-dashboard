import { Component, ElementRef, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { Avatar } from '../core/avatar';
import { BackLink } from '../core/back-link';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { Pager } from '../core/pager';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';
import { CenterDialog } from './center-dialog';
import { CenterMediaCard } from './center-media-card';
import { PasswordDialog } from './password-dialog';
import { Choice, PickerDialog } from './picker-dialog';
import { SeasonsCard } from './seasons-card';
import { StudentsCard } from './students-card';
import { UserDialog } from './user-dialog';
import { AuditDetails } from './audit-details';
import { AuditLogCard } from './audit-log-card';

/** One center: where it is, how it looks, and who teaches and learns there. */
@Component({
  selector: 'app-center',
  imports: [AuditDetails, AuditLogCard, Avatar, BackLink, CenterDialog, CenterMediaCard, LoadState, Pager, PasswordDialog, PickerDialog, RouterLink, SeasonsCard, StudentsCard, TextKeyPipe, UserDialog],
  templateUrl: './center.html',
})
export class CenterPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly dialog = viewChild.required(CenterDialog);
  protected readonly loginDialog = viewChild.required(UserDialog);
  protected readonly passwordDialog = viewChild.required(PasswordDialog);
  protected readonly picker = viewChild.required(PickerDialog);
  private readonly confirm = viewChild.required<ElementRef<HTMLDialogElement>>('confirm');
  protected readonly busy = signal(false);
  protected readonly page = linkedSignal({ source: this.id, computation: () => 0 });

  protected readonly loaded = rxResource({ params: () => this.id(), stream: ({ params }) => this.api.center(params) });
  protected readonly teachers = rxResource({
    params: () => (this.auth.can('USER_READ') ? { id: this.id(), page: this.page() } : undefined),
    stream: ({ params }) => this.api.centerTeachers(params.id, params.page),
  });

  protected readonly grades = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('grades') });

  protected readonly accounts = rxResource({
    params: () => (this.auth.can('CENTER_ACCOUNT_READ') ? this.id() : undefined),
    stream: ({ params }) => this.api.centerAccounts(params),
  });

  protected readonly searchTeachers = (search: string) =>
    this.api
      .users({ search, role: 'TEACHER', status: '', awaitingReview: false, sort: 'name', page: 0 })
      .pipe(map((page) => page.items.map((it): Choice => ({ id: it.id, name: it.fullName, detail: it.phone ?? it.email }))));

  protected takenIds(): string[] {
    return this.teachers.hasValue() ? this.teachers.value().items.map((it) => it.id) : [];
  }

  protected setActive(active: boolean): Promise<void> {
    return this.run(() => firstValueFrom(this.api.setCenterActive(this.id(), active)));
  }

  protected add(teacher: Choice): Promise<void> {
    return this.run(() => firstValueFrom(this.api.addToCenter(this.id(), teacher.id)));
  }

  protected remove(teacherId: string): Promise<void> {
    return this.run(async () => {
      await firstValueFrom(this.api.removeFromCenter(this.id(), teacherId));
      // The page would be empty after its only teacher left.
      if (this.takenIds().length === 1 && this.page() > 0) this.page.update((page) => page - 1);
    });
  }

  protected async delete(): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.deleteCenter(this.id()));
      this.toast.show(this.i18n.t('saved'));
      await this.router.navigateByUrl('/centers');
    } catch (error) {
      this.confirm().nativeElement.close();
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      this.busy.set(false);
    }
  }

  private async run(action: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.toast.show(this.i18n.t('saved'));
      this.teachers.reload();
      this.loaded.reload();
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      this.busy.set(false);
    }
  }
}
