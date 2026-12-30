import { Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { SeasonOwner } from '../core/models';
import { SeasonsCard } from './seasons-card';

/** The seasons that belong to the center that is signed in. Those of its teachers are on the page of each teacher. */
@Component({
  selector: 'app-my-seasons',
  imports: [SeasonsCard],
  template: `
    <h1 class="h3 mb-1">{{ i18n.t('mySeasons') }}</h1>
    <p class="text-secondary mb-4">{{ i18n.t('mySeasonsHint') }}</p>
    <app-seasons-card [owner]="owner" [grades]="grades.value()" />
  `,
})
export class MySeasonsPage {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  protected readonly owner: SeasonOwner = { kind: 'MY_CENTER' };
  protected readonly grades = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('grades') });
}
