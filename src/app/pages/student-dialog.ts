import { Component, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { I18n } from '../core/i18n';
import { Toast } from '../core/toast';

/** Adds a student to the center that is signed in. There is no search, because a center must not see who else uses the app. */
@Component({
  selector: 'app-student-dialog',
  imports: [FormsModule],
  template: `
    <dialog #box aria-labelledby="student-title">
      <form (ngSubmit)="save()" novalidate>
        <div class="vstack gap-3 p-4">
          <h2 id="student-title" class="h5 mb-0">{{ i18n.t('addStudent') }}</h2>
          <p class="text-secondary mb-0">{{ i18n.t('addStudentHint') }}</p>
          <div>
            <label class="form-label" for="student-identifier">{{ i18n.t('identifier') }}</label>
            <input id="student-identifier" name="identifier" class="form-control" [class.is-invalid]="fields()['identifier']" [(ngModel)]="identifier" dir="ltr" autocomplete="off" />
            @if (fields()['identifier']; as text) { <div class="invalid-feedback">{{ text }}</div> }
          </div>
          <div>
            <label class="form-label" for="student-name">{{ i18n.t('studentName') }}</label>
            <input id="student-name" name="name" class="form-control" [class.is-invalid]="fields()['name']" [(ngModel)]="name" dir="auto" autocomplete="off" />
            @if (fields()['name']; as text) { <div class="invalid-feedback">{{ text }}</div> }
          </div>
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
export class StudentDialog {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  readonly saved = output<void>();

  protected readonly identifier = signal('');
  protected readonly name = signal('');
  protected readonly error = signal('');
  protected readonly fields = signal<Record<string, string>>({});
  protected readonly busy = signal(false);

  open(): void {
    this.identifier.set('');
    this.name.set('');
    this.error.set('');
    this.fields.set({});
    this.box().nativeElement.showModal();
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.fields.set({});
    try {
      await firstValueFrom(this.api.addMyCenterStudent(this.identifier(), this.name()));
      this.box().nativeElement.close();
      this.toast.show(this.i18n.t('saved'));
      this.saved.emit();
    } catch (error) {
      const { message, fields } = this.errors.read(error);
      this.error.set(message);
      this.fields.set(fields);
    } finally {
      this.busy.set(false);
    }
  }
}
