import { Component, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { Center } from '../core/models';
import { Pager } from '../core/pager';
import { SortHeader } from '../core/sort-header';
import { Toast } from '../core/toast';
import { CenterDialog } from './center-dialog';

/** Learning centers. The teachers of each are on its details page. */
@Component({
  selector: 'app-centers',
  imports: [CenterDialog, LoadState, Pager, RouterLink, SortHeader],
  templateUrl: './centers.html',
})
export class CentersPage extends ListPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);

  readonly active = input<string>();
  protected readonly dialog = viewChild.required(CenterDialog);
  protected readonly busy = signal(false);

  protected readonly centers = rxResource({
    params: () => ({ search: this.q() ?? '', active: this.active() ?? '', sort: this.sort() ?? '', page: this.pageNumber(), size: this.size() }),
    stream: ({ params }) => this.api.centers(params),
  });
  protected readonly shown = this.keepRows(this.centers);

  protected async setActive(center: Center, event: Event): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.setCenterActive(center.id, (event.target as HTMLInputElement).checked));
      this.toast.show(this.i18n.t('saved'));
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      this.busy.set(false);
      this.centers.reload(); // Also puts a refused switch back.
    }
  }
}
