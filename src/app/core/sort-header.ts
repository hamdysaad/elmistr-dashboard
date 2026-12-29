import { Component, computed, input, output } from '@angular/core';

/** A column heading that sorts: up, then down, then back to the usual order. */
@Component({
  selector: 'th[appSort]',
  template: `
    <button type="button" class="sort" [class.active]="direction()" (click)="sortChange.emit(next())">
      <ng-content />
      <i class="bi" [class.bi-arrow-up]="direction() === 'ascending'" [class.bi-arrow-down]="direction() === 'descending'" [class.bi-arrow-down-up]="!direction()" aria-hidden="true"></i>
    </button>
  `,
  host: { scope: 'col', '[attr.aria-sort]': 'direction()' },
})
export class SortHeader {
  readonly appSort = input.required<string>();
  readonly current = input<string>();
  readonly sortChange = output<string | null>();

  protected readonly direction = computed(() => {
    const [field, order] = (this.current() ?? '').split(',');
    if (field !== this.appSort()) return null;
    return order === 'desc' ? 'descending' : 'ascending';
  });
  protected readonly next = computed(() => {
    if (!this.direction()) return this.appSort();
    return this.direction() === 'ascending' ? `${this.appSort()},desc` : null;
  });
}
