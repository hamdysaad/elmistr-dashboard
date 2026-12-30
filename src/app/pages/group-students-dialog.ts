import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Observable, firstValueFrom, map } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { I18n, TextKey } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { GroupStudent, SeasonOwner, Student, TeachingGroup } from '../core/models';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Choice, PickerDialog } from './picker-dialog';

const key = (student: Pick<GroupStudent, 'kind' | 'id'>) => `${student.kind}/${student.id}`;

/** Changes who is in a group and how they pay. Each change is saved at once. */
@Component({
  selector: 'app-group-students-dialog',
  imports: [FormsModule, LoadState, PickerDialog, TextKeyPipe],
  template: `
    <dialog #box aria-labelledby="group-students-title" (close)="closed()">
      <div class="vstack gap-3 p-4">
        <div>
          <h2 id="group-students-title" class="h5 mb-1"><bdi>{{ group()?.name }}</bdi></h2>
          <p class="text-secondary mb-0">{{ i18n.t(hint()) }}</p>
        </div>
        @if (loaded.hasValue()) {
          <ul class="list-unstyled mb-0">
            @for (student of students(); track student.kind + student.id) {
              <li class="d-flex flex-wrap align-items-center gap-2 py-2 border-top">
                <div class="flex-grow-1">
                  <bdi class="fw-medium">{{ student.fullName }}</bdi>
                  @if (student.pricePerSession !== null) { <div class="small text-secondary">{{ student.pricePerSession }} {{ i18n.t('perSession') }}</div> }
                </div>
                <select class="form-select form-select-sm w-auto" [disabled]="busy()" [attr.aria-label]="i18n.t('payment') + ': ' + student.fullName" [ngModel]="student.paysFor" (ngModelChange)="pay(student, $event)">
                  @for (it of lengths; track it) { <option [ngValue]="it">{{ i18n.t('pays.' + it | textKey) }}</option> }
                </select>
                <button type="button" class="btn btn-sm btn-outline-secondary" [disabled]="busy()" [attr.aria-label]="i18n.t('removeFromGroup') + ': ' + student.fullName" (click)="remove(student)"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
              </li>
            } @empty { <li class="text-secondary">{{ i18n.t('noStudents') }}</li> }
          </ul>
          <div><button type="button" class="btn btn-sm btn-outline-secondary" [disabled]="busy()" (click)="picker.open()"><i class="bi bi-person-plus me-1" aria-hidden="true"></i>{{ i18n.t('addStudent') }}</button></div>
        } @else { <app-load-state [error]="loaded.error()" (retry)="loaded.reload()" /> }
        @if (error()) { <div class="alert alert-danger mb-0" role="alert">{{ error() }}</div> }
      </div>
      <div class="dialog-footer"><button type="button" class="btn btn-outline-secondary" (click)="box.close()">{{ i18n.t('close') }}</button></div>
    </dialog>
    <app-picker-dialog #picker [heading]="i18n.t('chooseStudent')" [placeholder]="i18n.t('name')" [search]="findStudents" [taken]="taken()" (picked)="add($event)" />
  `,
})
export class GroupStudentsDialog {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  readonly owner = input.required<SeasonOwner>();
  /** When it closes after a change. */
  readonly changed = output<void>();

  protected readonly lengths: GroupStudent['paysFor'][] = ['ONE_SESSION', 'SEVERAL_SESSIONS', 'TERM', 'FULL_YEAR'];
  protected readonly group = signal<TeachingGroup | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  private dirty = false;

  protected readonly hint = computed<TextKey>(() => {
    const { kind } = this.owner();
    return kind === 'MY_CENTER' ? 'groupStudentsHint' : kind === 'CENTER' ? 'adminStudentsHint' : 'teacherStudentsHint';
  });
  protected readonly loaded = rxResource({ params: () => this.group()?.id, stream: ({ params }) => this.api.group(this.owner(), params) });
  protected readonly students = computed(() => (this.loaded.hasValue() ? this.loaded.value().students : []));
  protected readonly taken = computed(() => this.students().map(key));
  protected readonly findStudents = (search: string) => {
    const owner = this.owner();
    const found = owner.kind === 'MY_CENTER' ? this.api.myStudents({ search, sort: 'name', page: 0 }) : this.api.students(owner.kind === 'CENTER' ? 'centers' : 'users', owner.id, 0, search);
    return found.pipe(map((page) => page.items.map(toChoice)));
  };

  open(group: TeachingGroup): void {
    this.group.set(group);
    this.error.set('');
    this.dirty = false;
    this.box().nativeElement.showModal();
  }

  protected closed(): void {
    this.group.set(null);
    if (this.dirty) this.changed.emit();
  }

  protected add(choice: Choice): Promise<void> {
    const [kind, id] = choice.id.split('/') as [GroupStudent['kind'], string];
    return this.run((group) => this.api.saveGroupStudents(this.owner(), group, [...this.references(), { kind, id }]));
  }

  protected remove(student: GroupStudent): Promise<void> {
    return this.run((group) => this.api.saveGroupStudents(this.owner(), group, this.references().filter((it) => key(it) !== key(student))));
  }

  protected pay(student: GroupStudent, paysFor: GroupStudent['paysFor']): Promise<void> {
    return this.run((group) => this.api.updateGroupStudent(this.owner(), group, student, { paysFor }));
  }

  private references(): Pick<GroupStudent, 'kind' | 'id'>[] {
    return this.students().map(({ kind, id }) => ({ kind, id }));
  }

  private async run(change: (groupId: string) => Observable<unknown>): Promise<void> {
    const group = this.group();
    if (!group || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await firstValueFrom(change(group.id));
      this.dirty = true;
    } catch (error) {
      this.error.set(this.errors.read(error).message);
    } finally {
      this.busy.set(false);
      this.loaded.reload();
    }
  }
}

const toChoice = (student: Student): Choice => ({ id: key(student), name: student.fullName, detail: student.managedBy });
