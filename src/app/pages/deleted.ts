import { Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n, TextKey } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { DELETED_KINDS, DeletedRecord } from '../core/models';
import { Pager } from '../core/pager';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';

/** Everything that was deleted, one kind at a time, with a button to bring it back. */
@Component({
  selector: 'app-deleted',
  imports: [LoadState, Pager, RouterLink, TextKeyPipe],
  template: `
    <h1 class="h3 mb-1">{{ i18n.t('deletedRecords') }}</h1>
    <p class="text-secondary mb-4">{{ i18n.t('deletedRecordsHint') }}</p>
    <div class="card">
      <div class="d-flex flex-wrap gap-3 p-3 border-bottom">
        <div class="status-tabs" role="group" [attr.aria-label]="i18n.t('deletedRecords')">
          @for (option of kinds; track option) {
            <button [class.active]="option === shownKind()" [attr.aria-pressed]="option === shownKind()" (click)="filter({ kind: option, q: null })">{{ i18n.t('deletedKind.' + option | textKey) }}</button>
          }
        </div>
        <div class="search flex-grow-1">
          <i class="bi bi-search" aria-hidden="true"></i>
          <input type="search" class="form-control" [value]="q() ?? ''" (input)="searchLater($event)" [placeholder]="i18n.t('searchDeleted')" [attr.aria-label]="i18n.t('searchDeleted')" dir="auto" />
        </div>
      </div>
      <p class="text-secondary small px-3 py-2 mb-0 border-bottom">{{ i18n.t('restoreHint.' + shownKind() | textKey) }}</p>
      @if (records.error()) {
        <app-load-state [error]="records.error()" (retry)="records.reload()" />
      } @else if (shown(); as result) {
        @if (result.totalItems === 0) {
          <div class="empty">
            <i class="bi bi-trash3" aria-hidden="true"></i>
            <h2 class="h5 mb-0">{{ i18n.t(q() ? 'noResults' : 'noDeleted') }}</h2>
            @if (q()) { <button class="btn btn-outline-secondary" (click)="filter({ q: null })">{{ i18n.t('clearFilters') }}</button> }
          </div>
        } @else {
          <div class="table-responsive" [class.refreshing]="records.isLoading()" [attr.aria-busy]="records.isLoading()">
            <table class="table table-stack stack-pairs align-middle mb-0">
              <thead>
                <tr>
                  @if (shownKind() !== 'SEASON') { <th scope="col">{{ i18n.t(nameLabel()) }}</th> }
                  @if (hasDates()) { <th scope="col">{{ i18n.t('season') }}</th> }
                  @if (ownerLabel(); as label) { <th scope="col">{{ i18n.t(label) }}</th> }
                  <th scope="col">{{ i18n.t('deletedOn') }}</th>
                  <th scope="col">{{ i18n.t('deletedByWhom') }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (record of result.items; track record.id) {
                  <tr>
                    @if (shownKind() !== 'SEASON') { <td class="fw-medium"><bdi>{{ record.name }}</bdi></td> }
                    @if (hasDates()) { <td class="text-nowrap" [attr.data-label]="i18n.t('season')">{{ dates(record) }}</td> }
                    @if (ownerLabel(); as label) {
                      <td [attr.data-label]="i18n.t(label)">
                        @if (record.owner; as person) {
                          @if (auth.can('USER_READ')) { <a [routerLink]="['/users', person.id]"><bdi>{{ person.fullName || i18n.t('notSignedUp') }}</bdi></a> } @else { <bdi>{{ person.fullName || i18n.t('notSignedUp') }}</bdi> }
                        } @else { <bdi>{{ record.name }}</bdi> }
                      </td>
                    }
                    <td class="text-nowrap text-secondary" [attr.data-label]="i18n.t('deletedOn')">{{ i18n.dateTime(record.deletedAt) }}</td>
                    <td [attr.data-label]="i18n.t('deletedByWhom')"><bdi>{{ record.deletedBy?.fullName ?? '–' }}</bdi></td>
                    <td class="text-end">
                      <button class="btn btn-sm btn-outline-secondary" [disabled]="busy()" [attr.aria-label]="i18n.t('restore') + ': ' + (record.name ?? dates(record))" (click)="restore(record)">{{ i18n.t('restore') }}</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="pageNumber()" [totalPages]="result.totalPages" [total]="result.totalItems" [size]="result.size" (go)="goTo($event)" (sizeChange)="resize($event)" />
        }
      } @else { <app-load-state /> }
    </div>
  `,
})
export class DeletedPage extends ListPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);

  /** From the address, so it can be anything. */
  readonly kind = input<string>();
  protected readonly kinds = DELETED_KINDS;
  protected readonly shownKind = computed(() => DELETED_KINDS.find((it) => it === this.kind()) ?? 'CHILD');
  protected readonly hasDates = computed(() => this.shownKind() === 'SEASON' || this.shownKind() === 'GROUP');
  protected readonly nameLabel = computed<TextKey>(() => (this.shownKind() === 'GROUP' ? 'group' : this.shownKind() === 'CHILD' ? 'child' : 'recordName'));
  protected readonly ownerLabel = computed<TextKey | null>(() => (this.shownKind() === 'CHILD' ? 'role.USER' : this.hasDates() ? 'role.TEACHER' : null));
  protected readonly busy = signal(false);

  protected readonly records = rxResource({
    // The language too, because grades and subjects are named in it.
    params: () => ({ language: this.i18n.language(), kind: this.shownKind(), filter: { search: this.q() ?? '', sort: '', page: this.pageNumber(), size: this.size() } }),
    stream: ({ params }) => this.api.deleted(params.kind, params.filter),
  });
  protected readonly shown = this.keepRows(this.records);

  protected dates(record: DeletedRecord): string {
    return record.startDate && record.endDate ? `${this.i18n.day(record.startDate)} – ${this.i18n.day(record.endDate)}` : '';
  }

  protected async restore(record: DeletedRecord): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.restore(this.shownKind(), record.id));
      this.toast.show(this.i18n.t('restored'));
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      this.busy.set(false);
      this.records.reload();
    }
  }
}
