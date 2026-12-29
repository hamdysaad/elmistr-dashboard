import { Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, firstValueFrom, map } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { Memberships } from '../core/models';
import { Toast } from '../core/toast';
import { Choice, PickerDialog } from './picker-dialog';

interface Row {
  what: keyof Memberships;
  id: number;
  name: string;
}

/** The teachers and centers a user or child learns with: as many of each as they like. */
@Component({
  selector: 'app-memberships-card',
  imports: [LoadState, PickerDialog, RouterLink],
  template: `
    <section class="card">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 p-4 pb-3">
        <h2 class="h5 mb-0">{{ i18n.t('learningWith') }}</h2>
        @if (editable() && joined.hasValue()) {
          <div class="d-flex flex-wrap gap-2">
            <button class="btn btn-sm btn-outline-secondary" [disabled]="busy()" (click)="teacherPicker.open()">{{ i18n.t('addTeacher') }}</button>
            <button class="btn btn-sm btn-outline-secondary" [disabled]="busy()" (click)="centerPicker.open()">{{ i18n.t('addToCenter') }}</button>
          </div>
        }
      </div>
      @if (joined.hasValue()) {
        @if (rows().length === 0) { <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t('noMemberships') }}</p> }
        @else {
          <div class="table-responsive border-top">
            <table class="table align-middle mb-0">
              <tbody>
                @for (row of rows(); track row.what + row.id) {
                  <tr>
                    <td>
                      @if (row.what === 'teachers' || auth.can('CENTER_READ')) { <a class="row-link fw-medium" [routerLink]="[row.what === 'teachers' ? '/users' : '/centers', row.id]"><bdi>{{ row.name }}</bdi></a> }
                      @else { <bdi class="fw-medium">{{ row.name }}</bdi> }
                    </td>
                    <td><span class="role-tag">{{ i18n.t(row.what === 'teachers' ? 'role.TEACHER' : 'place.CENTER') }}</span></td>
                    <td class="text-end">
                      @if (editable()) { <button class="btn btn-sm btn-quiet" [disabled]="busy()" (click)="askToRemove(row)">{{ i18n.t('remove') }}</button> }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      } @else { <app-load-state [error]="joined.error()" (retry)="joined.reload()" /> }
    </section>
    <app-picker-dialog #teacherPicker [heading]="i18n.t('addTeacher')" [placeholder]="i18n.t('search')" [search]="searchTeachers" [taken]="taken('teachers')" (picked)="add('teachers', $event)" />
    <app-picker-dialog #centerPicker [heading]="i18n.t('addToCenter')" [placeholder]="i18n.t('searchCenters')" [search]="searchCenters" [taken]="taken('centers')" (picked)="add('centers', $event)" />
    <dialog #confirm aria-labelledby="leave-title" (close)="leaving.set(null)">
      @if (leaving(); as row) {
        <div class="p-4">
          <h2 id="leave-title" class="h5">{{ i18n.t(row.what === 'teachers' ? 'removeTeacherQuestion' : 'removeCenterQuestion') }}</h2>
          <p class="fw-medium mb-2"><bdi>{{ row.name }}</bdi></p>
          <p class="text-secondary mb-0">{{ i18n.t(row.what === 'teachers' ? 'removeTeacherExplain' : 'removeCenterExplain') }}</p>
        </div>
      }
      <div class="dialog-footer">
        <button class="btn btn-outline-secondary" (click)="confirm.close()">{{ i18n.t('cancel') }}</button>
        <button class="btn btn-danger" [disabled]="busy()" (click)="remove()">{{ i18n.t('remove') }}</button>
      </div>
    </dialog>
  `,
})
export class MembershipsCard {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  readonly of = input.required<'users' | 'children'>();
  readonly id = input.required<number>();
  readonly editable = input(false);
  /** Leaving a teacher also changes the groups. */
  readonly changed = output<void>();
  private readonly confirm = viewChild.required<ElementRef<HTMLDialogElement>>('confirm');
  protected readonly leaving = signal<Row | null>(null);

  protected readonly busy = signal(false);
  protected readonly joined = rxResource({
    params: () => ({ of: this.of(), id: this.id() }),
    stream: ({ params }) => this.api.memberships(params.of, params.id),
  });
  protected readonly rows = computed((): Row[] => {
    if (!this.joined.hasValue()) return [];
    const { teachers, centers } = this.joined.value();
    return [
      ...teachers.map((it) => ({ what: 'teachers' as const, id: it.id, name: it.fullName })),
      ...centers.map((it) => ({ what: 'centers' as const, id: it.id, name: it.name })),
    ];
  });

  protected readonly searchTeachers = (search: string) =>
    this.api
      .users({ search, role: 'TEACHER', status: 'ACTIVE', awaitingReview: false, sort: 'name', page: 0 })
      .pipe(map((page) => page.items.map((it): Choice => ({ id: it.id, name: it.fullName, detail: it.phone ?? it.email }))));
  protected readonly searchCenters = (search: string) =>
    this.api.centerOptions(search).pipe(map((page) => page.items.map((it): Choice => ({ id: it.id, name: it.name, detail: it.address }))));

  protected taken(what: keyof Memberships): number[] {
    return this.rows().filter((it) => it.what === what).map((it) => it.id);
  }

  protected add(what: keyof Memberships, choice: Choice): Promise<void> {
    return this.run(this.api.join(this.of(), this.id(), what, choice.id));
  }

  protected askToRemove(row: Row): void {
    this.leaving.set(row);
    this.confirm().nativeElement.showModal();
  }

  protected async remove(): Promise<void> {
    const row = this.leaving();
    if (row) await this.run(this.api.leave(this.of(), this.id(), row.what, row.id));
    this.confirm().nativeElement.close();
  }

  private async run(change: Observable<void>): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(change);
      this.toast.show(this.i18n.t('saved'));
      this.joined.reload();
      this.changed.emit();
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      this.busy.set(false);
    }
  }
}
