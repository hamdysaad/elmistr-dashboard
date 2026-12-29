import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { CatalogOption, TeachingGroup } from '../core/models';
import { OptionNamePipe } from '../core/option-name.pipe';
import { TextKeyPipe } from '../core/text-key.pipe';

/** A group with all its slots, and its students for those who may see them. */
@Component({
  selector: 'app-group-dialog',
  imports: [LoadState, OptionNamePipe, RouterLink, TextKeyPipe],
  template: `
    <dialog #dialog aria-labelledby="group-title" (close)="shown.set(null)">
      <div class="p-4">
        @if (shown(); as group) {
          <h2 id="group-title" class="h5 mb-3"><bdi>{{ group.name }}</bdi></h2>
          <dl class="details" style="grid-template-columns: 1fr 1fr">
            <div><dt>{{ i18n.t('grade') }}</dt><dd>{{ group.grade | optionName: grades() }}</dd></div>
            <div>
              <dt>{{ i18n.t('where') }}</dt>
              <dd>{{ i18n.t('place.' + group.place | textKey) }}@if (group.center; as center) { <div class="small text-secondary"><bdi>{{ center.name }}</bdi></div> }</dd>
            </div>
            <div><dt>{{ i18n.t('seatsTaken') }}</dt><dd>{{ group.studentCount }} {{ i18n.t('of') }} {{ group.seats }}</dd></div>
            <div><dt>{{ i18n.t('oneSession') }}</dt><dd>@if (group.price; as price) { {{ price.oneSession }} {{ i18n.t('egp') }} } @else { – }</dd></div>
          </dl>
          <h3 class="h6 mt-4 mb-2">{{ i18n.t('slots') }}</h3>
          <ul class="list-unstyled mb-0">
            @for (slot of group.slots; track $index) { <li class="py-2 border-top">{{ i18n.slot(slot) }}</li> }
          </ul>
        }
        @if (maySeeStudents()) {
          <h3 class="h6 mt-4 mb-2">{{ i18n.t('students') }}</h3>
          @if (students.hasValue()) {
            <ul class="list-unstyled mb-0">
              @for (student of students.value().students; track student.kind + student.id) {
                <li class="d-flex justify-content-between align-items-start gap-3 py-2 border-top">
                  <div>
                    @if (atMyCenter() || student.kind === 'USER' || auth.can('CHILD_READ')) {
                      <a class="row-link fw-medium" [routerLink]="atMyCenter() ? ['/my-students', student.kind, student.id] : [student.kind === 'CHILD' ? '/children' : '/users', student.id]" (click)="dialog.close()"><bdi>{{ student.fullName }}</bdi></a>
                    } @else { <bdi class="fw-medium">{{ student.fullName }}</bdi> }
                    <div class="small text-secondary">
                      {{ i18n.t('pays.' + student.paysFor | textKey) }}@if (student.pricePerSession !== null) {&ngsp;· {{ student.pricePerSession }} {{ i18n.t('perSession') }} }
                    </div>
                  </div>
                  @if (student.paidInCash) { <span class="role-tag">{{ i18n.t('paidInCash') }}</span> }
                </li>
              } @empty { <li class="text-secondary">{{ i18n.t('noStudents') }}</li> }
            </ul>
          } @else { <app-load-state [error]="students.error()" (retry)="students.reload()" /> }
        }
      </div>
      <div class="dialog-footer"><button class="btn btn-outline-secondary" (click)="dialog.close()">{{ i18n.t('close') }}</button></div>
    </dialog>
  `,
})
export class GroupDialog {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  readonly grades = input<CatalogOption[]>();
  /** For a center account, which sees only the groups that meet there. */
  readonly atMyCenter = input(false);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly maySeeStudents = computed(() => this.auth.can(this.atMyCenter() ? 'MY_STUDENTS_READ' : 'MEMBERSHIP_READ'));
  private readonly teacherId = signal('');
  protected readonly shown = signal<TeachingGroup | null>(null);
  protected readonly students = rxResource({
    params: () => (this.shown() && this.maySeeStudents() ? { teacher: this.teacherId(), group: this.shown()!.id } : undefined),
    stream: ({ params }) => this.api.group(params.teacher, params.group, this.atMyCenter()),
  });

  open(teacherId: string, group: TeachingGroup): void {
    this.teacherId.set(teacherId);
    this.shown.set(group);
    this.dialog().nativeElement.showModal();
  }
}
