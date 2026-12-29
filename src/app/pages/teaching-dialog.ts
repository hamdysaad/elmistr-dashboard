import { Component, ElementRef, WritableSignal, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { I18n } from '../core/i18n';
import { CatalogOption, TeacherProfile } from '../core/models';
import { Toast } from '../core/toast';

/** Chooses the subjects and grades of a teacher: as many of each as they teach. */
@Component({
  selector: 'app-teaching-dialog',
  imports: [FormsModule],
  template: `
    <dialog #box aria-labelledby="teaching-title">
      <form (ngSubmit)="save()" novalidate>
        <div class="vstack gap-3 p-4">
          <h2 id="teaching-title" class="h5 mb-0">{{ i18n.t('editTeaching') }}</h2>
          <fieldset>
            <legend class="form-label fs-6">{{ i18n.t('subjects') }}</legend>
            <div class="d-flex flex-wrap gap-2">
              @for (option of shownSubjects(); track option.code) {
                <input type="checkbox" class="btn-check" [id]="'subjects-' + option.code" [checked]="subjects().includes(option.code)" (change)="toggle(subjects, option.code)" />
                <label class="btn btn-choice" [attr.for]="'subjects-' + option.code">
                  <i class="bi" [class.bi-check-lg]="subjects().includes(option.code)" [class.bi-plus-lg]="!subjects().includes(option.code)" aria-hidden="true"></i>
                  {{ option.name }}
                </label>
              }
            </div>
          </fieldset>
          <fieldset>
            <legend class="form-label fs-6">{{ i18n.t('grades') }}</legend>
            <div class="d-flex flex-wrap gap-2">
              @for (option of shownGrades(); track option.code) {
                <input type="checkbox" class="btn-check" [id]="'grades-' + option.code" [checked]="grades().includes(option.code)" (change)="toggle(grades, option.code)" />
                <label class="btn btn-choice" [attr.for]="'grades-' + option.code">
                  <i class="bi" [class.bi-check-lg]="grades().includes(option.code)" [class.bi-plus-lg]="!grades().includes(option.code)" aria-hidden="true"></i>
                  {{ option.name }}
                </label>
              }
            </div>
          </fieldset>
          @if (removesGrade()) { <div class="alert alert-warning mb-0" role="status">{{ i18n.t('removesPrices') }}</div> }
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
export class TeachingDialog {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');

  readonly userId = input.required<number>();
  readonly subjectOptions = input.required<CatalogOption[]>();
  readonly gradeOptions = input.required<CatalogOption[]>();
  readonly saved = output<void>();

  private readonly before = signal<Pick<TeacherProfile, 'subjects' | 'grades'>>({ subjects: [], grades: [] });
  protected readonly subjects = signal<string[]>([]);
  protected readonly grades = signal<string[]>([]);
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  /** Something switched off can be kept, but not newly chosen. */
  protected readonly shownSubjects = computed(() => this.subjectOptions().filter((it) => it.active || this.before().subjects.includes(it.code)));
  protected readonly shownGrades = computed(() => this.gradeOptions().filter((it) => it.active || this.before().grades.includes(it.code)));
  protected readonly removesGrade = computed(() => this.before().grades.some((it) => !this.grades().includes(it)));

  open(profile: TeacherProfile): void {
    this.before.set(profile);
    this.subjects.set(profile.subjects);
    this.grades.set(profile.grades);
    this.error.set('');
    this.box().nativeElement.showModal();
  }

  protected toggle(chosen: WritableSignal<string[]>, code: string): void {
    chosen.update((codes) => (codes.includes(code) ? codes.filter((it) => it !== code) : [...codes, code]));
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    if (this.subjects().length === 0) {
      this.error.set(this.i18n.t('chooseSubject'));
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.api.updateTeaching(this.userId(), { subjects: this.subjects(), grades: this.grades() }));
      this.toast.show(this.i18n.t('saved'));
      this.box().nativeElement.close();
      this.saved.emit();
    } catch (error) {
      this.error.set(this.errors.read(error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
