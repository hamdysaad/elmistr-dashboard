import { Component, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { OptionNamePipe } from '../core/option-name.pipe';
import { Pager } from '../core/pager';

/** The users and children who learn with a teacher or at a center. */
@Component({
  selector: 'app-students-card',
  imports: [LoadState, OptionNamePipe, Pager, RouterLink],
  template: `
    <section class="card">
      <h2 class="h5 p-4 pb-3 mb-0">{{ i18n.t('students') }}</h2>
      @if (students.hasValue()) {
        @let result = students.value();
        @if (result.items.length === 0) { <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t('noStudents') }}</p> }
        @else {
          <div class="table-responsive border-top">
            <table class="table table-stack align-middle mb-0">
              <tbody>
                @for (student of result.items; track student.kind + student.id) {
                  <tr>
                    <td>
                      <a class="row-link fw-medium" [routerLink]="[student.kind === 'CHILD' ? '/children' : '/users', student.id]"><bdi>{{ student.fullName }}</bdi></a>
                      @if (student.managedBy) { <div class="small text-secondary">{{ i18n.t('managedBy') }} <bdi>{{ student.managedBy }}</bdi></div> }
                    </td>
                    <td><span class="role-tag">{{ i18n.t(student.kind === 'CHILD' ? 'child' : 'role.USER') }}</span></td>
                    <td [attr.data-label]="i18n.t('grade')">@if (student.grade) { {{ student.grade | optionName: (grades.hasValue() ? grades.value() : undefined) }} } @else { – }</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="page()" [totalPages]="result.totalPages" (go)="page.set($event)" />
        }
      } @else { <app-load-state [error]="students.error()" (retry)="students.reload()" /> }
    </section>
  `,
})
export class StudentsCard {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly of = input.required<'users' | 'centers'>();
  readonly id = input.required<string>();

  protected readonly page = linkedSignal({ source: this.id, computation: () => 0 });
  protected readonly students = rxResource({
    params: () => ({ of: this.of(), id: this.id(), page: this.page() }),
    stream: ({ params }) => this.api.students(params.of, params.id, params.page),
  });
  protected readonly grades = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('grades') });
}
