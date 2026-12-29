import { Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { CatalogEntry, CatalogKind } from '../core/models';
import { Pager } from '../core/pager';
import { SortHeader } from '../core/sort-header';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';
import { AuditDetails } from './audit-details';

/** Grades or subjects: the route says which. */
@Component({
  selector: 'app-catalog',
  imports: [AuditDetails, FormsModule, LoadState, Pager, SortHeader, TextKeyPipe],
  templateUrl: './catalog.html',
})
export class CatalogPage extends ListPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);

  readonly kind = input.required<CatalogKind>();
  readonly active = input<string>();

  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  private readonly confirm = viewChild.required<ElementRef<HTMLDialogElement>>('confirm');
  /** The entry in the open dialog, or null while adding one. */
  protected readonly entry = signal<CatalogEntry | null>(null);
  protected readonly code = signal('');
  protected readonly nameEn = signal('');
  protected readonly nameAr = signal('');
  protected readonly sortOrder = signal<number | null>(null);
  protected readonly error = signal('');
  protected readonly fields = signal<Record<string, string>>({});
  protected readonly busy = signal(false);

  protected readonly entries = rxResource({
    params: () => ({
      kind: this.kind(),
      filter: { search: this.q() ?? '', active: this.active() ?? '', sort: this.sort() ?? '', page: this.pageNumber(), size: this.size() },
    }),
    stream: ({ params }) => this.api.catalog(params.kind, params.filter),
  });
  protected readonly shown = this.keepRows(this.entries);

  protected may(action: 'CREATE' | 'UPDATE' | 'DELETE'): boolean {
    return this.auth.can(`${this.kind() === 'grades' ? 'GRADE' : 'SUBJECT'}_${action}`);
  }

  protected open(entry: CatalogEntry | null): void {
    this.entry.set(entry);
    this.code.set(entry?.code ?? '');
    this.nameEn.set(entry?.nameEn ?? '');
    this.nameAr.set(entry?.nameAr ?? '');
    this.sortOrder.set(entry?.sortOrder ?? this.nextOrder());
    this.error.set('');
    this.fields.set({});
    this.box().nativeElement.showModal();
  }

  /** After everything on screen, with room to put others in between. */
  private nextOrder(): number {
    return Math.max(0, ...(this.shown()?.items ?? []).map((it) => it.sortOrder)) + 10;
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.fields.set({});
    try {
      const entry = this.entry();
      // An empty or broken number is sent as it is, so the backend explains what is wrong.
      const details = { nameEn: this.nameEn(), nameAr: this.nameAr(), sortOrder: this.sortOrder() as number };
      await firstValueFrom<unknown>(
        entry
          ? this.api.updateEntry(this.kind(), entry.id, details)
          : this.api.createEntry(this.kind(), { code: this.code().trim().toUpperCase(), ...details }),
      );
      this.box().nativeElement.close();
      this.done();
    } catch (error) {
      const { message, fields } = this.errors.read(error);
      this.error.set(message);
      this.fields.set(fields);
    } finally {
      this.busy.set(false);
    }
  }

  protected setActive(entry: CatalogEntry, event: Event): Promise<void> {
    return this.run(() => firstValueFrom(this.api.updateEntry(this.kind(), entry.id, { active: (event.target as HTMLInputElement).checked })));
  }

  protected askToDelete(entry: CatalogEntry): void {
    this.entry.set(entry);
    this.confirm().nativeElement.showModal();
  }

  protected async remove(): Promise<void> {
    const entry = this.entry();
    if (entry) await this.run(() => firstValueFrom(this.api.deleteEntry(this.kind(), entry.id)));
    this.confirm().nativeElement.close();
  }

  private async run(action: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.done();
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
      this.entries.reload(); // Puts a refused switch back.
    } finally {
      this.busy.set(false);
    }
  }

  private done(): void {
    this.toast.show(this.i18n.t('saved'));
    this.entries.reload();
  }
}
