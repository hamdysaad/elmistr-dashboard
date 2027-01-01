import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { CatalogOption, SeasonOwner, TeachingGroup } from '../core/models';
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
            @if (owner()?.kind !== 'ME') { <div><dt>{{ i18n.t('role.TEACHER') }}</dt><dd><bdi>{{ group.teacher.fullName }}</bdi></dd></div> }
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
              @for (student of students.value().students; track student.kind + student.id; let index = $index) {
                <li class="d-flex justify-content-between align-items-start gap-3 py-2 border-top">
                  <div>
                    @if (forCenter() || auth.can(student.kind === 'USER' ? 'USER_READ' : 'CHILD_READ')) {
                      <a class="row-link fw-medium" [routerLink]="forCenter() ? ['/my-students', student.kind, student.id] : [student.kind === 'CHILD' ? '/children' : '/users', student.id]" (click)="dialog.close()"><bdi>{{ student.fullName }}</bdi></a>
                    } @else { <bdi class="fw-medium">{{ student.fullName }}</bdi> }
                    <div class="small text-secondary">
                      {{ i18n.t('pays.' + student.paysFor | textKey) }}@if (student.pricePerSession !== null) {&ngsp;· {{ student.pricePerSession }} {{ i18n.t('perSession') }} }
                    </div>
                    @let done = students.value().studentProgress[index];
                    @if (done.sessionCount > 0) {
                      <div class="small text-secondary">
                        {{ i18n.t('cameTo') }} {{ done.attendedCount }} {{ i18n.t('of') }} {{ done.sessionCount }}@if (done.quizAverage !== null) {&ngsp;· {{ i18n.t('quizAverage') }} {{ done.quizAverage }} {{ i18n.t('outOfTen') }} }
                      </div>
                    }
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
  /** Whose season it is in. */
  protected readonly owner = signal<SeasonOwner | null>(null);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /** The students have other pages for a center account. */
  protected readonly forCenter = computed(() => this.owner()?.kind === 'MY_CENTER' || this.owner()?.kind === 'TEACHER_AT_MY_CENTER');
  protected readonly maySeeStudents = computed(() => this.owner()?.kind === 'ME' || this.auth.can(this.forCenter() ? 'MY_STUDENTS_READ' : 'MEMBERSHIP_READ'));
  protected readonly shown = signal<TeachingGroup | null>(null);
  protected readonly students = rxResource({
    params: () => (this.shown() && this.owner() && this.maySeeStudents() ? { owner: this.owner()!, id: this.shown()!.id } : undefined),
    stream: ({ params }) => this.api.group(params.owner, params.id),
  });

  open(owner: SeasonOwner, group: TeachingGroup): void {
    this.owner.set(owner);
    this.shown.set(group);
    this.dialog().nativeElement.showModal();
  }
}
