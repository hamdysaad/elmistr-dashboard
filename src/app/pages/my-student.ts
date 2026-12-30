import { Component, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { Avatar } from '../core/avatar';
import { BackLink } from '../core/back-link';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { Student } from '../core/models';
import { OptionNamePipe } from '../core/option-name.pipe';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';
import { AttendanceCard } from './attendance-card';
import { StudyGroupsCard } from './study-groups-card';

/** A student of the center that is signed in. */
@Component({
  selector: 'app-my-student',
  imports: [AttendanceCard, Avatar, BackLink, LoadState, OptionNamePipe, RouterLink, StudyGroupsCard, TextKeyPipe],
  template: `
    <app-back-link list="/my-students">{{ i18n.t('myStudents') }}</app-back-link>
    @if (loaded.hasValue()) {
      @let student = loaded.value();
      <header class="d-flex align-items-center gap-3 mb-4">
        <app-avatar [name]="student.fullName" />
        <h1 class="h3 mb-0"><bdi>{{ student.fullName }}</bdi></h1>
        <span class="role-tag">{{ i18n.t(student.kind === 'CHILD' ? 'child' : 'role.USER') }}</span>
        @if (student.ownStudent && auth.can('MY_STUDENTS_UPDATE')) { <button class="btn btn-outline-secondary ms-auto" (click)="confirm.showModal()">{{ i18n.t('remove') }}</button> }
      </header>
      <div class="vstack gap-4">
        <section class="card p-4">
          <h2 class="h5 mb-3">{{ i18n.t('details') }}</h2>
          <dl class="details">
            <div><dt>{{ i18n.t('grade') }}</dt><dd>@if (student.grade) { {{ student.grade | optionName: (grades.hasValue() ? grades.value() : undefined) }} } @else { – }</dd></div>
            @if (student.schoolType) {
              <div><dt>{{ i18n.t('schoolType') }}</dt><dd>{{ i18n.t('schoolType.' + student.schoolType | textKey) }}</dd></div>
              <div><dt>{{ i18n.t('school') }}</dt><dd><bdi>{{ student.school ?? '–' }}</bdi></dd></div>
            }
            @if (student.managedBy) {
              <div><dt>{{ i18n.t('managedBy') }}</dt><dd><bdi>{{ student.managedBy }}</bdi>@if (student.relation) { <div class="small text-secondary">{{ i18n.t('relation.' + student.relation | textKey) }}</div> }</dd></div>
            }
          </dl>
        </section>
        <app-study-groups-card [grades]="grades.hasValue() ? grades.value() : undefined" [kind]="student.kind" [id]="student.id" [atMyCenter]="true" />
        <app-attendance-card [kind]="student.kind" [id]="student.id" [atMyCenter]="true" />
        <section class="card">
          <h2 class="h5 p-4 pb-3 mb-0">{{ i18n.t('teachersHere') }}</h2>
          @if (student.teachers.length === 0) { <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t('noTeachers') }}</p> }
          @else {
            <div class="table-responsive border-top">
              <table class="table align-middle mb-0">
                <tbody>
                  @for (teacher of student.teachers; track teacher.id) {
                    <tr>
                      <td><a class="row-link fw-medium" [routerLink]="['/my-teachers', teacher.id]"><bdi>{{ teacher.fullName }}</bdi></a></td>
                      <td><div class="d-flex flex-wrap gap-1">@for (code of teacher.subjects; track code) { <span class="role-tag">{{ code | optionName: (subjects.hasValue() ? subjects.value() : undefined) }}</span> }</div></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      </div>
    } @else { <div class="card"><app-load-state [error]="loaded.error()" (retry)="loaded.reload()" /></div> }
    <dialog #confirm aria-labelledby="remove-title">
      <div class="p-4">
        <h2 id="remove-title" class="h5">{{ i18n.t('removeStudentQuestion') }}</h2>
        <p class="text-secondary mb-0">{{ i18n.t('removeStudentExplain') }}</p>
      </div>
      <div class="dialog-footer">
        <button class="btn btn-outline-secondary" (click)="confirm.close()">{{ i18n.t('cancel') }}</button>
        <button class="btn btn-danger" [disabled]="busy()" (click)="remove(confirm)">{{ i18n.t('remove') }}</button>
      </div>
    </dialog>
  `,
})
export class MyStudentPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly router = inject(Router);
  protected readonly busy = signal(false);
  readonly kind = input.required<Student['kind']>();
  readonly id = input.required<string>();

  protected readonly loaded = rxResource({
    params: () => ({ kind: this.kind(), id: this.id() }),
    stream: ({ params }) => this.api.myCenterStudent(params.kind, params.id),
  });
  protected readonly grades = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('grades') });
  protected readonly subjects = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('subjects') });

  protected async remove(question: HTMLDialogElement): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.removeMyCenterStudent(this.kind(), this.id()));
      this.toast.show(this.i18n.t('saved'));
      await this.router.navigateByUrl('/my-students');
    } catch (error) {
      question.close();
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      this.busy.set(false);
    }
  }
}
