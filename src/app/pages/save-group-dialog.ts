import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, forkJoin, map } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { I18n } from '../core/i18n';
import { CatalogOption, Place, SaveGroup, SeasonOwner, SeasonSlot, TeachingGroup } from '../core/models';
import { OptionNamePipe } from '../core/option-name.pipe';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';
import { Choice, PickerDialog } from './picker-dialog';

/** Adds a group with one or more slots to the season of a teacher or center, or edits one. */
@Component({
  selector: 'app-save-group-dialog',
  imports: [FormsModule, OptionNamePipe, PickerDialog, TextKeyPipe],
  template: `
    <dialog #box aria-labelledby="group-form-title">
      <form (ngSubmit)="save()" novalidate>
        <div class="vstack gap-3 p-4">
          <h2 id="group-form-title" class="h5 mb-0">{{ i18n.t(group() ? 'editGroup' : 'addGroup') }}</h2>
          @if (ofCenter()) {
            <div>
              <div class="form-label">{{ i18n.t('role.TEACHER') }}</div>
              @if (group()) { <bdi class="fw-medium">{{ teacher()?.name }}</bdi> }
              @else {
                <button type="button" class="btn btn-outline-secondary w-100 text-start" (click)="picker.open()"><bdi>{{ teacher()?.name ?? i18n.t('chooseTeacher') }}</bdi></button>
                <div class="form-text">{{ i18n.t('teacherFixed') }}</div>
              }
            </div>
          }
          <div>
            <label class="form-label" for="group-form-name">{{ i18n.t('groupName') }}</label>
            <input id="group-form-name" name="name" class="form-control" [class.is-invalid]="fields()['name']" [(ngModel)]="name" dir="auto" autocomplete="off" />
            @if (fields()['name']; as text) { <div class="invalid-feedback">{{ text }}</div> }
          </div>
          <div class="row g-3">
            <div class="col-7">
              <label class="form-label" for="group-form-grade">{{ i18n.t('grade') }}</label>
              <select id="group-form-grade" name="grade" class="form-select" [disabled]="!teacherId()" [(ngModel)]="grade">
                @for (code of taught(); track code) { <option [ngValue]="code">{{ code | optionName: grades() }}</option> }
              </select>
              @if (!teacherId()) { <div class="form-text">{{ i18n.t('chooseTeacherFirst') }}</div> }
            </div>
            <div class="col-5">
              <label class="form-label" for="group-form-seats">{{ i18n.t('seats') }}</label>
              <input id="group-form-seats" name="seats" type="number" min="1" max="500" class="form-control" [class.is-invalid]="fields()['seats']" [(ngModel)]="seats" />
              @if (fields()['seats']; as text) { <div class="invalid-feedback">{{ text }}</div> }
            </div>
          </div>
          @if (!ofCenter()) {
            <div class="row g-3">
              <div class="col-6">
                <label class="form-label" for="group-form-place">{{ i18n.t('where') }}</label>
                <select id="group-form-place" name="place" class="form-select" [(ngModel)]="place">
                  @for (it of places(); track it) { <option [ngValue]="it">{{ i18n.t('place.' + it | textKey) }}</option> }
                </select>
              </div>
              @if (place() === 'CENTER') {
                <div class="col-6">
                  <label class="form-label" for="group-form-center">{{ i18n.t('chooseCenter') }}</label>
                  <select id="group-form-center" name="center" class="form-select" [(ngModel)]="centerId">
                    @for (it of centers(); track it.id) { <option [ngValue]="it.id">{{ it.name }}</option> }
                  </select>
                </div>
              }
            </div>
          }
          <fieldset>
            <legend class="form-label fs-6">{{ i18n.t('chooseSlots') }}</legend>
            @for (slot of choices(); track slot.id) {
              <div class="form-check">
                <input class="form-check-input" type="checkbox" [id]="'group-slot-' + slot.id" [checked]="slotIds().includes(slot.id)" (change)="toggle(slot.id)" />
                <label class="form-check-label" [for]="'group-slot-' + slot.id">{{ i18n.slot(slot) }}</label>
              </div>
            } @empty { <p class="text-secondary mb-0">{{ i18n.t('noFreeSlots') }}</p> }
          </fieldset>
          @if (error()) { <div class="alert alert-danger mb-0" role="alert">{{ error() }}</div> }
        </div>
        <div class="dialog-footer">
          <button type="button" class="btn btn-outline-secondary" (click)="box.close()">{{ i18n.t('cancel') }}</button>
          <button class="btn btn-primary" [disabled]="busy() || !complete()">{{ i18n.t('save') }}</button>
        </div>
      </form>
    </dialog>
    <app-picker-dialog #picker [heading]="i18n.t('chooseTeacher')" [placeholder]="i18n.t('name')" [search]="findTeachers" (picked)="choose($event)" />
  `,
})
export class SaveGroupDialog {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  readonly owner = input.required<SeasonOwner>();
  readonly seasonId = input.required<string>();
  /** All of the season. */
  readonly slots = input.required<SeasonSlot[]>();
  readonly grades = input<CatalogOption[]>();
  readonly saved = output<void>();

  protected readonly group = signal<TeachingGroup | null>(null);
  protected readonly teacher = signal<Pick<Choice, 'id' | 'name'> | null>(null);
  protected readonly name = signal('');
  protected readonly grade = signal('');
  protected readonly seats = signal<number | null>(null);
  protected readonly place = signal<Place | null>(null);
  protected readonly centerId = signal<string | null>(null);
  protected readonly slotIds = signal<string[]>([]);
  protected readonly error = signal('');
  protected readonly fields = signal<Record<string, string>>({});
  protected readonly busy = signal(false);

  /** The groups of a center each have a teacher to choose. */
  protected readonly ofCenter = computed(() => this.owner().kind !== 'TEACHER');
  protected readonly teacherId = computed(() => {
    const owner = this.owner();
    return owner.kind === 'TEACHER' ? owner.id : this.teacher()?.id;
  });
  /** The free ones, and those the group already has. */
  protected readonly choices = computed(() => this.slots().filter((it) => !it.group || it.group.id === this.group()?.id));
  private readonly opened = signal(false);
  /** What the teacher offers. */
  private readonly offer = rxResource({
    params: () => (this.opened() && this.teacherId() ? { owner: this.owner().kind, id: this.teacherId()! } : undefined),
    stream: ({ params: { owner, id } }) =>
      owner === 'MY_CENTER'
        ? this.api.myCenterTeacher(id).pipe(map(({ profile }) => ({ grades: profile.grades, places: [] })))
        : owner === 'CENTER'
          ? this.api.teacherProfile(id).pipe(map(({ grades }) => ({ grades, places: [] })))
          : forkJoin([this.api.teacherProfile(id), this.api.placesAndPrices(id)]).pipe(map(([{ grades }, { places }]) => ({ grades, places }))),
  });
  /** Also what the group has now, which the teacher may no longer offer. The same goes for the two below. */
  protected readonly taught = computed(() => withCurrent(this.offer.hasValue() ? this.offer.value().grades : [], this.group()?.grade));
  protected readonly places = computed(() => withCurrent(this.offer.hasValue() ? this.offer.value().places.map((it) => it.place) : [], this.group()?.place));
  protected readonly centers = computed(() => {
    const offered: { id: string; name: string }[] = this.offer.hasValue() ? this.offer.value().places.flatMap((it) => it.centers) : [];
    const now = this.group()?.center;
    return now && !offered.some((it) => it.id === now.id) ? [now, ...offered] : offered;
  });
  protected readonly complete = computed(
    () =>
      !!this.teacherId() && this.name().trim() !== '' && this.grade() !== '' && !!this.seats() && this.slotIds().length > 0 &&
      (this.ofCenter() || (!!this.place() && (this.place() !== 'CENTER' || !!this.centerId()))),
  );
  protected readonly findTeachers = (search: string) => {
    const owner = this.owner();
    if (owner.kind === 'CENTER') return this.api.centerTeachers(owner.id, 0, search).pipe(map((page) => page.items.map(toChoice)));
    return this.api.myCenterTeachers({ search, sort: 'name', page: 0 }).pipe(map((page) => page.items.map(toChoice)));
  };

  open(group: TeachingGroup | null): void {
    this.opened.set(true);
    this.group.set(group);
    this.teacher.set(group ? { id: group.teacher.id, name: group.teacher.fullName } : null);
    this.name.set(group?.name ?? '');
    this.grade.set(group?.grade ?? '');
    this.seats.set(group?.seats ?? 12);
    this.place.set(group?.place ?? null);
    this.centerId.set(group?.center?.id ?? null);
    this.slotIds.set(group?.slots.map((it) => it.id) ?? []);
    this.error.set('');
    this.fields.set({});
    this.box().nativeElement.showModal();
  }

  protected toggle(id: string): void {
    this.slotIds.update((ids) => (ids.includes(id) ? ids.filter((it) => it !== id) : [...ids, id]));
  }

  protected choose(teacher: Choice): void {
    if (teacher.id !== this.teacher()?.id) this.grade.set('');
    this.teacher.set(teacher);
  }

  protected async save(): Promise<void> {
    if (this.busy() || !this.complete()) return;
    const id = this.group()?.id;
    const group: SaveGroup = {
      name: this.name(),
      grade: this.grade(),
      seats: this.seats()!,
      slotIds: this.slotIds(),
      ...(this.ofCenter() ? (id ? {} : { teacherId: this.teacherId() }) : { place: this.place()!, centerId: this.place() === 'CENTER' ? this.centerId() : null }),
    };
    this.busy.set(true);
    this.error.set('');
    this.fields.set({});
    try {
      await firstValueFrom(id ? this.api.updateGroup(this.owner(), id, group) : this.api.addGroup(this.owner(), this.seasonId(), group));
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

const toChoice = (teacher: { id: string; fullName: string }): Choice => ({ id: teacher.id, name: teacher.fullName, detail: null });

function withCurrent<T>(offered: T[], now: T | undefined): T[] {
  return now !== undefined && !offered.includes(now) ? [now, ...offered] : offered;
}
