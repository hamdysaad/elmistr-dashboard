import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { I18n } from '../core/i18n';
import { SaveSlot, SeasonOwner, SeasonSlot, Slot } from '../core/models';
import { Toast } from '../core/toast';

/** From Saturday, the first day of the week. */
const DAYS: Slot['day'][] = ['SATURDAY', 'SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'];

/** One line of the form. */
interface Time {
  day: Slot['day'] | 'DATE';
  date: string;
  startTime: string;
  minutes: number | null;
}

const NEW_TIME: Time = { day: 'SATURDAY', date: '', startTime: '', minutes: 90 };

/** Adds slots to a season, or changes the time of one. */
@Component({
  selector: 'app-slots-dialog',
  imports: [FormsModule],
  template: `
    <dialog #box aria-labelledby="slots-title">
      <form (ngSubmit)="save()" novalidate>
        <div class="vstack gap-3 p-4">
          <h2 id="slots-title" class="h5 mb-0">{{ i18n.t(slot() ? 'editSlot' : 'addSlots') }}</h2>
          @if (forGroup()) { <p class="text-secondary mb-0">{{ i18n.t('slotsForGroup') }}</p> }
          @if (slot(); as saved) {
            @if (saved.group; as group) { <p class="text-secondary mb-0">{{ i18n.t('movesGroup') }} <bdi class="fw-medium">{{ group.name }}</bdi>. {{ i18n.t('heldKeepTime') }}</p> }
          }
          <div>
            @for (time of times(); track time; let index = $index) {
              <div class="d-flex flex-wrap gap-2 mb-2">
                <select class="form-select w-auto flex-grow-1" [name]="'day' + index" [attr.aria-label]="i18n.t('day')" [ngModel]="time.day" (ngModelChange)="change(index, { day: $event })">
                  @for (day of days; track day) { <option [ngValue]="day">{{ i18n.weekday(day) }}</option> }
                  <option ngValue="DATE">{{ i18n.t('onDate') }}</option>
                </select>
                @if (time.day === 'DATE') {
                  <input type="date" class="form-control w-auto" [name]="'date' + index" [min]="firstDay()" [max]="lastDay()" [attr.aria-label]="i18n.t('date')" [ngModel]="time.date" (change)="change(index, { date: valueOf($event) })" />
                }
                <input type="time" class="form-control w-auto" [name]="'time' + index" [attr.aria-label]="i18n.t('startTime')" [ngModel]="time.startTime" (change)="change(index, { startTime: valueOf($event) })" />
                <input type="number" min="15" max="480" step="5" class="form-control" style="width: 5.5rem" [name]="'minutes' + index" [attr.aria-label]="i18n.t('lengthInMinutes')" [ngModel]="time.minutes" (change)="change(index, { minutes: +valueOf($event) || null })" />
                @if (!slot()) { <button type="button" class="btn btn-outline-secondary" [disabled]="times().length === 1" [attr.aria-label]="i18n.t('remove')" (click)="removeTime(index)"><i class="bi bi-x-lg" aria-hidden="true"></i></button> }
              </div>
            }
            @if (!slot()) { <button type="button" class="btn btn-sm btn-outline-secondary" (click)="addTime()"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>{{ i18n.t('addTime') }}</button> }
          </div>
          @if (error()) { <div class="alert alert-danger mb-0" role="alert">{{ error() }}</div> }
        </div>
        <div class="dialog-footer">
          <button type="button" class="btn btn-outline-secondary" (click)="box.close()">{{ i18n.t('cancel') }}</button>
          <button class="btn btn-primary" [disabled]="busy() || !complete()">{{ i18n.t('save') }}</button>
        </div>
      </form>
    </dialog>
  `,
})
export class SlotsDialog {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  readonly owner = input.required<SeasonOwner>();
  readonly seasonId = input.required<string>();
  readonly firstDay = input('');
  readonly lastDay = input('');
  /** Whether a new group comes next. */
  readonly saved = output<boolean>();

  protected readonly days = DAYS;
  protected readonly slot = signal<SeasonSlot | null>(null);
  /** The first step of a new group, when no slot is free. */
  protected readonly forGroup = signal(false);
  protected readonly times = signal<Time[]>([]);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly complete = computed(() => this.times().every((it) => it.startTime && it.minutes && (it.day !== 'DATE' || it.date)));

  open(slot: SeasonSlot | null, forGroup = false): void {
    this.forGroup.set(forGroup);
    this.slot.set(slot);
    this.times.set([slot ? { day: slot.date ? 'DATE' : slot.day, date: slot.date ?? '', startTime: slot.startTime, minutes: slot.minutes } : NEW_TIME]);
    this.error.set('');
    this.box().nativeElement.showModal();
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected change(index: number, change: Partial<Time>): void {
    this.times.update((times) => times.map((it, at) => (at === index ? { ...it, ...change } : it)));
  }

  protected addTime(): void {
    this.times.update((times) => [...times, { ...(times.at(-1) ?? NEW_TIME) }]);
  }

  protected removeTime(index: number): void {
    this.times.update((times) => times.filter((_, at) => at !== index));
  }

  protected async save(): Promise<void> {
    if (this.busy() || !this.complete()) return;
    const slots = this.times().map(
      (it): SaveSlot => ({ day: it.day === 'DATE' ? null : it.day, date: it.day === 'DATE' ? it.date : null, startTime: it.startTime, minutes: it.minutes! }),
    );
    this.busy.set(true);
    this.error.set('');
    try {
      const id = this.slot()?.id;
      if (id) await firstValueFrom(this.api.updateSlot(this.owner(), id, slots[0]));
      else await firstValueFrom(this.api.addSlots(this.owner(), this.seasonId(), slots));
      this.box().nativeElement.close();
      this.toast.show(this.i18n.t('saved'));
      this.saved.emit(this.forGroup());
    } catch (error) {
      this.error.set(this.errors.read(error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
