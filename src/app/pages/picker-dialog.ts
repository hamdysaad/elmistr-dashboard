import { Component, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';

export interface Choice {
  id: number;
  name: string;
  detail: string | null;
}

let count = 0;

/** Searches a long list on the server and picks one item. */
@Component({
  selector: 'app-picker-dialog',
  imports: [LoadState],
  template: `
    <dialog #box [attr.aria-labelledby]="titleId" (close)="opened.set(false)">
      <div class="vstack gap-3 p-4">
        <h2 [id]="titleId" class="h5 mb-0">{{ heading() }}</h2>
        <div class="search">
          <i class="bi bi-search" aria-hidden="true"></i>
          <input #text type="search" class="form-control" (input)="searchLater(text.value)" [placeholder]="placeholder()" [attr.aria-label]="placeholder()" dir="auto" />
        </div>
        @if (choices.hasValue()) {
          <div class="choices">
            @for (choice of choices.value(); track choice.id) {
              <button type="button" [disabled]="taken().includes(choice.id)" (click)="pick(choice)">
                <span><bdi class="fw-medium">{{ choice.name }}</bdi><bdi class="d-block small text-secondary">{{ choice.detail }}</bdi></span>
                <i class="bi" [class.bi-check-lg]="taken().includes(choice.id)" [class.bi-plus-lg]="!taken().includes(choice.id)" aria-hidden="true"></i>
              </button>
            } @empty { <p class="text-secondary mb-0">{{ i18n.t('noResults') }}</p> }
          </div>
        } @else { <app-load-state [error]="choices.error()" (retry)="choices.reload()" /> }
      </div>
      <div class="dialog-footer"><button type="button" class="btn btn-outline-secondary" (click)="box.close()">{{ i18n.t('cancel') }}</button></div>
    </dialog>
  `,
})
export class PickerDialog {
  protected readonly i18n = inject(I18n);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  private readonly text = viewChild.required<ElementRef<HTMLInputElement>>('text');
  /** A page can have several of these. */
  protected readonly titleId = `picker-title-${count++}`;
  private timer?: ReturnType<typeof setTimeout>;

  readonly heading = input.required<string>();
  readonly placeholder = input.required<string>();
  readonly search = input.required<(text: string) => Observable<Choice[]>>();
  /** Already chosen, so they cannot be picked again. */
  readonly taken = input<number[]>([]);
  readonly picked = output<Choice>();

  protected readonly opened = signal(false);
  private readonly query = signal('');
  protected readonly choices = rxResource({
    params: () => (this.opened() ? { text: this.query(), search: this.search() } : undefined),
    stream: ({ params }) => params.search(params.text),
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  open(): void {
    this.text().nativeElement.value = '';
    this.query.set('');
    this.opened.set(true);
    this.box().nativeElement.showModal();
  }

  protected searchLater(text: string): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.query.set(text.trim()), 300);
  }

  protected pick(choice: Choice): void {
    this.box().nativeElement.close();
    this.picked.emit(choice);
  }
}
