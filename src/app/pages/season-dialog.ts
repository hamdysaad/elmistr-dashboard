import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { I18n } from '../core/i18n';
import { Season, SeasonOwner } from '../core/models';
import { Toast } from '../core/toast';

/** Adds a season to a teacher or center, or changes its dates. */
@Component({
  selector: 'app-season-dialog',
  imports: [FormsModule],
  template: `
    <dialog #box aria-labelledby="season-title">
      <form (ngSubmit)="save()" novalidate>
        <div class="vstack gap-3 p-4">
          <h2 id="season-title" class="h5 mb-0">{{ i18n.t(season() ? 'editSeason' : 'addSeason') }}</h2>
          <div>
            <label class="form-label" for="season-start">{{ i18n.t('firstDay') }}</label>
            <input id="season-start" name="start" type="date" class="form-control" [class.is-invalid]="fields()['startDate']" [(ngModel)]="start" />
          </div>
          <div>
            <label class="form-label" for="season-end">{{ i18n.t('lastDay') }}</label>
            <input id="season-end" name="end" type="date" class="form-control" [class.is-invalid]="fields()['endDate']" [min]="start()" [(ngModel)]="end" />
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
export class SeasonDialog {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  readonly owner = input.required<SeasonOwner>();
  /** With the id of the season. */
  readonly saved = output<string>();

  protected readonly season = signal<Season | null>(null);
  protected readonly start = signal('');
  protected readonly end = signal('');
  protected readonly error = signal('');
  protected readonly fields = signal<Record<string, string>>({});
  protected readonly busy = signal(false);
  protected readonly complete = computed(() => this.start() !== '' && this.end() !== '');

  open(season: Season | null): void {
    this.season.set(season);
    this.start.set(season?.startDate ?? '');
    this.end.set(season?.endDate ?? '');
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
      const { id } = await firstValueFrom(this.api.saveSeason(this.owner(), this.season()?.id ?? null, { startDate: this.start(), endDate: this.end() }));
      this.box().nativeElement.close();
      this.toast.show(this.i18n.t('saved'));
      this.saved.emit(id);
    } catch (error) {
      const { message, fields } = this.errors.read(error);
      this.error.set(message);
      this.fields.set(fields);
    } finally {
      this.busy.set(false);
    }
  }
}
