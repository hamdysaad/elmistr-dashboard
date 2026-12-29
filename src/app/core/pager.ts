import { Component, computed, inject, input, output } from '@angular/core';
import { I18n } from './i18n';

/** The most the backend sends at once. */
export const MAX_PAGE_SIZE = 100;

/** The first and last page and those around the current one. Null stands for the pages left out. */
export function visiblePages(current: number, total: number): (number | null)[] {
  const shown = [...new Set([0, current - 1, current, current + 1, total - 1])].filter((it) => it >= 0 && it < total).sort((a, b) => a - b);
  return shown.flatMap((page, index) => {
    const gap = index === 0 ? 0 : page - shown[index - 1];
    // A gap of one page is shown as that page, because dots would take the same space.
    return gap === 2 ? [page - 1, page] : gap > 2 ? [null, page] : [page];
  });
}

/** Moves between pages. With [total] and [size] it also shows how many there are and lets people type the size. */
@Component({
  selector: 'app-pager',
  template: `
    @if (totalPages() > 1 || (total() && size())) {
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 p-3 border-top">
        @if (total(); as total) {
          @if (size(); as size) {
            <div class="d-flex flex-wrap align-items-center gap-3 text-secondary">
              <span aria-live="polite">{{ page() * size + 1 }}–{{ last() }} {{ i18n.t('of') }} {{ total }}</span>
              <label class="d-flex align-items-center gap-2">
                {{ i18n.t('perPage') }}
                <input type="number" class="form-control form-control-sm page-size" min="1" [max]="maxSize" step="1" [value]="size" (change)="resize($event)" />
              </label>
            </div>
          }
        }
        <span class="text-secondary">{{ i18n.t('page') }} {{ page() + 1 }} {{ i18n.t('of') }} {{ totalPages() }}</span>
        @if (totalPages() > 1) {
          <nav [attr.aria-label]="i18n.t('page')">
            <ul class="pagination flex-wrap mb-0">
              <li class="page-item" [class.disabled]="page() === 0"><button class="page-link" [disabled]="page() === 0" (click)="go.emit(0)">{{ i18n.t('firstPage') }}</button></li>
              <li class="page-item" [class.disabled]="page() === 0"><button class="page-link" [disabled]="page() === 0" (click)="go.emit(page() - 1)">{{ i18n.t('previous') }}</button></li>
              @for (item of pages(); track $index) {
                @if (item === null) { <li class="page-item page-number disabled" aria-hidden="true"><span class="page-link">…</span></li> }
                @else {
                  <li class="page-item page-number" [class.active]="item === page()">
                    <button class="page-link" [attr.aria-current]="item === page() ? 'page' : null" [attr.aria-label]="i18n.t('page') + ' ' + (item + 1)" (click)="go.emit(item)">{{ item + 1 }}</button>
                  </li>
                }
              }
              <li class="page-item" [class.disabled]="page() + 1 >= totalPages()"><button class="page-link" [disabled]="page() + 1 >= totalPages()" (click)="go.emit(page() + 1)">{{ i18n.t('next') }}</button></li>
              <li class="page-item" [class.disabled]="page() + 1 >= totalPages()"><button class="page-link" [disabled]="page() + 1 >= totalPages()" (click)="go.emit(totalPages() - 1)">{{ i18n.t('lastPage') }}</button></li>
            </ul>
          </nav>
        }
      </div>
    }
  `,
})
export class Pager {
  protected readonly i18n = inject(I18n);
  protected readonly maxSize = MAX_PAGE_SIZE;
  readonly page = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly total = input<number>();
  readonly size = input<number>();
  readonly go = output<number>();
  readonly sizeChange = output<number>();

  protected readonly pages = computed(() => visiblePages(this.page(), this.totalPages()));
  protected readonly last = computed(() => Math.min((this.page() + 1) * (this.size() ?? 0), this.total() ?? 0));

  protected resize(event: Event): void {
    const box = event.target as HTMLInputElement;
    const size = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.trunc(Number(box.value)) || (this.size() ?? 1)));
    box.value = String(size); // Shows the size really used, after something like 0 or 500.
    if (size !== this.size()) this.sizeChange.emit(size);
  }
}
