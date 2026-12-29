import { Component, inject, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { CenterDialog } from './center-dialog';
import { CenterMediaCard } from './center-media-card';

/** The center that is signed in. Only admins change its teachers, or whether it is active. */
@Component({
  selector: 'app-my-center',
  imports: [CenterDialog, CenterMediaCard, LoadState, RouterLink],
  template: `
    @if (loaded.hasValue()) {
      @let center = loaded.value();
      <header class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <h1 class="h3 mb-0"><bdi>{{ center.name }}</bdi></h1>
        @if (auth.can('MY_CENTER_UPDATE')) { <button class="btn btn-outline-secondary" (click)="dialog().open(center)">{{ i18n.t('edit') }}</button> }
      </header>
      <div class="vstack gap-4">
        <section class="card p-4">
          <h2 class="h5 mb-3">{{ i18n.t('details') }}</h2>
          <dl class="details">
            <div><dt>{{ i18n.t('address') }}</dt><dd><bdi>{{ center.address ?? '–' }}</bdi></dd></div>
            <div>
              <dt>{{ i18n.t('location') }}</dt>
              <dd>
                @if (center.lat !== null) {
                  <a [href]="'https://www.google.com/maps/search/?api=1&query=' + center.lat + ',' + center.lng" target="_blank" rel="noopener noreferrer" [title]="i18n.t('openMap')"><bdi dir="ltr">{{ center.lat }}, {{ center.lng }}</bdi></a>
                } @else { – }
              </dd>
            </div>
            <div><dt>{{ i18n.t('teachers') }}</dt><dd><a routerLink="/my-teachers">{{ center.teacherCount }}</a></dd></div>
            <div><dt>{{ i18n.t('students') }}</dt><dd><a routerLink="/my-students">{{ center.studentCount }}</a></dd></div>
          </dl>
        </section>

        <app-center-media-card [center]="center" [own]="true" [editable]="auth.can('MY_CENTER_UPDATE')" (changed)="loaded.reload()" />
      </div>
    } @else { <div class="card"><app-load-state [error]="loaded.error()" (retry)="loaded.reload()" /></div> }
    <app-center-dialog [own]="true" (saved)="loaded.reload()" />
  `,
})
export class MyCenterPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  protected readonly dialog = viewChild.required(CenterDialog);
  private readonly api = inject(Api);

  protected readonly loaded = rxResource({ stream: () => this.api.myCenter() });
}
