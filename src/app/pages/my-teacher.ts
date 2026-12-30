import { Component, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Avatar } from '../core/avatar';
import { BackLink } from '../core/back-link';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { OptionNamePipe } from '../core/option-name.pipe';
import { Pager } from '../core/pager';
import { SeasonsCard } from './seasons-card';
import { SessionsCard } from './sessions-card';

/** A teacher of the center that is signed in. */
@Component({
  selector: 'app-my-teacher',
  imports: [Avatar, BackLink, LoadState, OptionNamePipe, Pager, RouterLink, SeasonsCard, SessionsCard],
  template: `
    <app-back-link list="/my-teachers">{{ i18n.t('myTeachers') }}</app-back-link>
    @if (loaded.hasValue()) {
      @let teacher = loaded.value();
      @let profile = teacher.profile;
      <header class="d-flex align-items-center gap-3 mb-4">
        <app-avatar [name]="teacher.fullName" />
        <h1 class="h3 mb-0"><bdi>{{ teacher.fullName }}</bdi></h1>
      </header>
      <div class="vstack gap-4">
        <section class="card">
          <div class="p-4">
            <h2 class="h5 mb-3">{{ i18n.t('teaching') }}</h2>
            <dl class="details">
              <div><dt>{{ i18n.t('subjects') }}</dt><dd class="d-flex flex-wrap gap-1">@for (code of profile.subjects; track code) { <span class="role-tag">{{ code | optionName: subjectNames() }}</span> } @empty { – }</dd></div>
              <div><dt>{{ i18n.t('grades') }}</dt><dd class="d-flex flex-wrap gap-1">@for (code of profile.grades; track code) { <span class="role-tag">{{ code | optionName: gradeNames() }}</span> } @empty { – }</dd></div>
              <div><dt>{{ i18n.t('experience') }}</dt><dd>{{ profile.yearsOfExperience ?? '–' }}</dd></div>
              <div><dt>{{ i18n.t('takingNewStudents') }}</dt><dd>{{ i18n.t(profile.takingNewStudents ? 'yes' : 'no') }}</dd></div>
            </dl>
            @if (profile.about) {
              <h3 class="h6 mt-3 mb-1">{{ i18n.t('about') }}</h3>
              <p class="mb-0 preserve-lines" dir="auto">{{ profile.about }}</p>
            }
          </div>
          @if (teacher.prices.length > 0) {
            <div class="table-responsive border-top">
              <table class="table table-stack stack-pairs align-middle mb-0">
                <caption class="caption-top px-3 pb-1">{{ i18n.t('pricesCaption') }}</caption>
                <thead>
                  <tr>
                    <th scope="col">{{ i18n.t('grade') }}</th>
                    <th scope="col">{{ i18n.t('oneSession') }}</th>
                    <th scope="col">{{ i18n.t('severalSessions') }}</th>
                    <th scope="col">{{ i18n.t('term') }}</th>
                    <th scope="col">{{ i18n.t('fullYear') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (price of teacher.prices; track price.grade) {
                    <tr>
                      <td [attr.data-label]="i18n.t('grade')">{{ price.grade | optionName: gradeNames() }}</td>
                      <td [attr.data-label]="i18n.t('oneSession')">{{ price.oneSession }}</td>
                      <td [attr.data-label]="i18n.t('severalSessions')">{{ price.severalSessions }}</td>
                      <td [attr.data-label]="i18n.t('term')">{{ price.term }}</td>
                      <td [attr.data-label]="i18n.t('fullYear')">{{ price.fullYear }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>

        <app-seasons-card [owner]="{ kind: 'TEACHER_AT_MY_CENTER', id: teacher.id }" [grades]="gradeNames()" />
        <app-sessions-card [teacherId]="teacher.id" [atMyCenter]="true" />

        <section class="card">
          <h2 class="h5 p-4 pb-3 mb-0">{{ i18n.t('studentsHere') }}</h2>
          @if (students.hasValue()) {
            @let result = students.value();
            @if (result.items.length === 0) { <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t('noStudents') }}</p> }
            @else {
              <div class="table-responsive border-top">
                <table class="table table-stack align-middle mb-0">
                  <tbody>
                    @for (student of result.items; track student.kind + student.id) {
                      <tr>
                        <td><a class="row-link fw-medium" [routerLink]="['/my-students', student.kind, student.id]"><bdi>{{ student.fullName }}</bdi></a></td>
                        <td><span class="role-tag">{{ i18n.t(student.kind === 'CHILD' ? 'child' : 'role.USER') }}</span></td>
                        <td [attr.data-label]="i18n.t('grade')">@if (student.grade) { {{ student.grade | optionName: gradeNames() }} } @else { – }</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <app-pager [page]="page()" [totalPages]="result.totalPages" (go)="page.set($event)" />
            }
          } @else { <app-load-state [error]="students.error()" (retry)="students.reload()" /> }
        </section>
      </div>
    } @else { <div class="card"><app-load-state [error]="loaded.error()" (retry)="loaded.reload()" /></div> }
  `,
})
export class MyTeacherPage {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly id = input.required<string>();

  protected readonly page = linkedSignal({ source: this.id, computation: () => 0 });
  protected readonly loaded = rxResource({ params: () => this.id(), stream: ({ params }) => this.api.myCenterTeacher(params) });
  protected readonly students = rxResource({
    params: () => ({ id: this.id(), page: this.page() }),
    stream: ({ params }) => this.api.myCenterTeacherStudents(params.id, params.page),
  });
  private readonly grades = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('grades') });
  private readonly subjects = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('subjects') });
  protected gradeNames() {
    return this.grades.hasValue() ? this.grades.value() : undefined;
  }
  protected subjectNames() {
    return this.subjects.hasValue() ? this.subjects.value() : undefined;
  }
}
