import { Component, computed, inject, input, output } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { SeasonOverview } from '../core/models';
import { PickerDialog } from './picker-dialog';

/** Limits a list to one season. There can be many, so it is searched for in a dialog. */
@Component({
  selector: 'app-season-filter',
  imports: [PickerDialog],
  template: `
    <div class="btn-group mw-100">
      <button type="button" class="btn btn-outline-secondary text-truncate" (click)="picker.open()">
        <i class="bi bi-calendar3 me-2" aria-hidden="true"></i>{{ i18n.t(seasonId() ? 'season' : 'allSeasons') }}@if (chosen(); as season) {: <bdi>{{ season.name }}</bdi>, {{ season.detail }} }
      </button>
      @if (seasonId()) {
        <button type="button" class="btn btn-outline-secondary flex-grow-0" [attr.aria-label]="i18n.t('allSeasons')" (click)="picked.emit(null)"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
      }
    </div>
    <app-picker-dialog #picker [heading]="i18n.t('chooseSeason')" [placeholder]="i18n.t('searchSeasons')" [search]="find" [taken]="taken()" (picked)="picked.emit($event.id)" />
  `,
})
export class SeasonFilter {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly seasonId = input<string>();
  readonly atMyCenter = input(false);
  /** Null for all seasons. */
  readonly picked = output<string | null>();

  protected readonly taken = computed(() => (this.seasonId() ? [this.seasonId()!] : []));
  /** Only the id is in the address, so its name is asked for. */
  private readonly named = rxResource({
    params: () => (this.seasonId() ? { id: this.seasonId()!, atMyCenter: this.atMyCenter() } : undefined),
    stream: ({ params }) => this.api.seasonsToFilter({ id: params.id }, params.atMyCenter).pipe(map((page) => page.items[0])),
  });
  protected readonly chosen = computed(() => {
    const found = this.named.hasValue() ? this.named.value() : undefined;
    return found && this.toChoice(found);
  });
  protected readonly find = (search: string) => this.api.seasonsToFilter({ search }, this.atMyCenter()).pipe(map((page) => page.items.map((it) => this.toChoice(it))));

  private toChoice({ season, center, teacher }: SeasonOverview) {
    return { id: season.id, name: center?.name ?? teacher?.fullName ?? '–', detail: `${this.i18n.day(season.startDate)} – ${this.i18n.day(season.endDate)}` };
  }
}
