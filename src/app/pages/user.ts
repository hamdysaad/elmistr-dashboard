import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom, forkJoin, map } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { Avatar } from '../core/avatar';
import { BackLink } from '../core/back-link';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { TeacherFile, User, UserStatus } from '../core/models';
import { OptionNamePipe } from '../core/option-name.pipe';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';
import { AttendanceCard } from './attendance-card';
import { TeacherFileView } from './teacher-file';
import { MembershipsCard } from './memberships-card';
import { MoneyCard } from './money-card';
import { ParentsCard } from './parents-card';
import { Choice, PickerDialog } from './picker-dialog';
import { PlanCard } from './plan-card';
import { SeasonsCard } from './seasons-card';
import { StudentsCard } from './students-card';
import { StudyGroupsCard } from './study-groups-card';
import { TeachingDialog } from './teaching-dialog';
import { UserDialog } from './user-dialog';
import { AuditDetails } from './audit-details';
import { AuditLogCard } from './audit-log-card';
import { SessionsCard } from './sessions-card';

/** Everything about one user. For a teacher this is also where their documents are checked. */
@Component({
  selector: 'app-user',
  imports: [AttendanceCard, AuditDetails, AuditLogCard, Avatar, BackLink, FormsModule, LoadState, MembershipsCard, MoneyCard, OptionNamePipe, ParentsCard, PickerDialog, PlanCard, RouterLink, SeasonsCard, SessionsCard, StudentsCard, StudyGroupsCard, TeacherFileView, TeachingDialog, TextKeyPipe, UserDialog],
  templateUrl: './user.html',
})
export class UserPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);

  readonly id = input.required<string>();

  protected readonly dialog = viewChild.required(UserDialog);
  protected readonly centerPicker = viewChild.required(PickerDialog);
  protected readonly teachingDialog = viewChild.required(TeachingDialog);
  private readonly confirm = viewChild.required<ElementRef<HTMLDialogElement>>('confirm');
  private readonly rejection = viewChild.required<ElementRef<HTMLDialogElement>>('rejection');
  protected readonly reason = signal('');
  protected readonly reasonError = signal('');
  protected readonly busy = signal(false);

  protected readonly loaded = rxResource({ params: () => this.id(), stream: ({ params }) => this.api.user(params) });
  protected readonly user = computed(() => (this.loaded.hasValue() ? this.loaded.value() : null));
  private readonly teacherId = computed(() => (this.user()?.roles.includes('TEACHER') ? this.id() : undefined));
  private readonly userId = computed(() => (this.user()?.roles.includes('USER') ? this.id() : undefined));

  protected readonly teacher = rxResource({
    params: () => this.teacherId(),
    stream: ({ params }) => forkJoin({ profile: this.api.teacherProfile(params), offer: this.api.placesAndPrices(params) }),
  });
  protected readonly files = rxResource({
    params: () => (this.auth.can('TEACHER_REVIEW') ? this.teacherId() : undefined),
    stream: ({ params }) => this.api.files(params),
  });
  protected readonly children = rxResource({
    params: () => (this.auth.can('CHILD_READ') ? this.userId() : undefined),
    stream: ({ params }) => this.api.children(params),
  });

  private readonly options = rxResource({
    params: () => this.i18n.language(),
    stream: () => forkJoin({ grades: this.api.catalogOptions('grades'), subjects: this.api.catalogOptions('subjects') }),
  });
  protected readonly grades = computed(() => (this.options.hasValue() ? this.options.value().grades : []));
  protected readonly subjects = computed(() => (this.options.hasValue() ? this.options.value().subjects : []));

  protected readonly centers = computed(() => (this.teacher.hasValue() ? this.teacher.value().offer.places.flatMap((it) => it.centers) : []));
  protected readonly centerIds = computed(() => this.centers().map((it) => it.id));

  protected readonly searchCenters = (search: string) =>
    this.api
      .centerOptions(search)
      .pipe(map((page) => page.items.map((it): Choice => ({ id: it.id, name: it.name, detail: it.address }))));

  protected addCenter(center: Choice): Promise<void> {
    return this.run(async () => {
      await firstValueFrom(this.api.addToCenter(center.id, this.id()));
      this.teacher.reload();
    });
  }

  protected removeCenter(centerId: string): Promise<void> {
    return this.run(async () => {
      await firstValueFrom(this.api.removeFromCenter(centerId, this.id()));
      this.teacher.reload();
    });
  }

  protected askToSuspend(): void {
    this.confirm().nativeElement.showModal();
  }

  protected async setStatus(user: User, status: UserStatus): Promise<void> {
    await this.run(async () => {
      this.loaded.set(await firstValueFrom(this.api.updateStatus(user.id, status)));
      this.files.reload(); // Approving also marks the files as checked.
    });
    this.confirm().nativeElement.close();
  }

  protected askForReason(): void {
    this.reason.set('');
    this.reasonError.set('');
    this.rejection().nativeElement.showModal();
  }

  protected async reject(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      this.loaded.set(await firstValueFrom(this.api.rejectTeacher(this.id(), this.reason())));
      this.rejection().nativeElement.close();
      this.toast.show(this.i18n.t('saved'));
    } catch (error) {
      const { message, fields } = this.errors.read(error);
      this.reasonError.set(fields['reason'] ?? message);
    } finally {
      this.busy.set(false);
    }
  }

  protected check(file: TeacherFile): Promise<void> {
    return this.run(async () => {
      await firstValueFrom(this.api.checkFile(this.id(), file.id));
      this.files.reload();
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.toast.show(this.i18n.t('saved'));
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      this.busy.set(false);
    }
  }
}
