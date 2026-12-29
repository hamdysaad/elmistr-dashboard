import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { Changes } from '../core/changes';
import { I18n, TextKey } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { AuditChange, AuditLogEntry, CatalogOption } from '../core/models';
import { Pager } from '../core/pager';

/** What each field is called. Fields the backend adds later show their own name until they are added here. */
const FIELDS: Record<string, TextKey> = {
  firstName: 'firstName', lastName: 'lastName', email: 'email', emailVerified: 'emailVerified', phone: 'phone', phoneVerified: 'phoneVerified',
  status: 'status', relation: 'relation', grade: 'grade', about: 'about', yearsOfExperience: 'experience', takingNewStudents: 'takingNewStudents',
  reviewRequestedAt: 'sentForReview', rejectionReason: 'rejectionReason', roles: 'roles', subjects: 'subjects', grades: 'grades',
  teachingPlaces: 'teachingPlaces', placeDetails: 'placeDetails', prices: 'prices', documents: 'documents', checkedDocuments: 'checkedDocuments',
  schoolType: 'schoolType', school: 'school', name: 'centerName', address: 'address', lat: 'latitude', lng: 'longitude', active: 'active',
  children: 'children', students: 'students', teachers: 'teachers', centers: 'teachesAt', studyCenters: 'learnsAt', media: 'imagesAndVideos', logins: 'centerLogins',
};

/** Fields whose values are codes, with the start of the keys that name them. */
const CODES: Record<string, string> = {
  status: 'status', relation: 'relation', schoolType: 'schoolType', roles: 'role', teachingPlaces: 'place', documents: 'file', checkedDocuments: 'file',
};

/** Every change to a user, child or center, newest first. Shows nothing to those who may not see it. */
@Component({
  selector: 'app-audit-log-card',
  imports: [LoadState, Pager, RouterLink],
  template: `
    @if (auth.can('AUDIT_READ')) {
      <section class="card">
        <h2 class="h5 p-4 pb-3 mb-0">{{ i18n.t('auditLog') }}</h2>
        @if (log.hasValue()) {
          @let result = log.value();
          @if (result.items.length === 0) { <p class="text-secondary px-4 pb-4 mb-0">{{ i18n.t('noAuditLog') }}</p> }
          @else {
            <div class="table-responsive border-top">
              <table class="table table-stack mb-0">
                <thead>
                  <tr>
                    <th scope="col">{{ i18n.t('when') }}</th>
                    <th scope="col">{{ i18n.t('who') }}</th>
                    <th scope="col">{{ i18n.t('whatChanged') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (entry of result.items; track entry.id) {
                    <tr>
                      <td class="text-nowrap" [attr.data-label]="i18n.t('when')">{{ i18n.dateTime(entry.at) }}</td>
                      <td [attr.data-label]="i18n.t('who')">
                        @if (entry.by; as person) {
                          @if (auth.can('USER_READ')) { <a class="row-link" [routerLink]="['/users', person.id]"><bdi>{{ person.fullName }}</bdi></a> } @else { <bdi>{{ person.fullName }}</bdi> }
                        } @else { <span class="text-secondary">{{ i18n.t('notSignedIn') }}</span> }
                      </td>
                      <td class="audit-changes" [attr.data-label]="i18n.t('whatChanged')">
                        @switch (entry.action) {
                          @case ('CREATED') { {{ i18n.t('created') }} }
                          @case ('DELETED') { {{ i18n.t('deleted') }} }
                          @case ('RESTORED') { {{ i18n.t('restored') }} }
                          @default {
                            @for (change of entry.changes; track change.field) {
                              @if (change.field === 'password') { <div>{{ i18n.t('passwordWasChanged') }}</div> }
                              @else {
                                <div>
                                  <span class="text-secondary">{{ label(change) }}:</span>&ngsp;
                                  @if (isList(change)) {
                                    @for (value of change.added; track $index) { <span class="audit-value"><i class="bi bi-plus-lg" aria-hidden="true"></i><span class="visually-hidden">{{ i18n.t('added') }}</span>&ngsp;<bdi>{{ show(change.field, value) }}</bdi></span>&ngsp; }
                                    @for (value of change.removed; track $index) { <span class="audit-value"><i class="bi bi-dash-lg" aria-hidden="true"></i><span class="visually-hidden">{{ i18n.t('removed') }}</span>&ngsp;<bdi><s>{{ show(change.field, value) }}</s></bdi></span>&ngsp; }
                                  } @else {
                                    <bdi>{{ show(change.field, change.from) }}</bdi>&ngsp;
                                    <i class="bi bi-arrow-right flip-rtl d-inline-block mx-1" aria-hidden="true"></i><span class="visually-hidden">{{ i18n.t('changedTo') }}</span>&ngsp;
                                    <bdi>{{ show(change.field, change.to) }}</bdi>
                                  }
                                </div>
                              }
                            }
                          }
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <app-pager [page]="page()" [totalPages]="result.totalPages" (go)="page.set($event)" />
          }
        } @else { <app-load-state [error]="log.error()" (retry)="log.reload()" /> }
      </section>
    }
  `,
})
export class AuditLogCard {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly changes = inject(Changes);
  readonly kind = input.required<'USER' | 'CHILD' | 'CENTER'>();
  readonly id = input.required<number>();

  /** Back to the newest after something is saved on this page. */
  protected readonly page = linkedSignal({ source: () => ({ id: this.id(), changes: this.changes.count() }), computation: () => 0 });
  private readonly request = computed(() => ({ kind: this.kind(), id: this.id(), page: this.page(), changes: this.changes.count() }));
  protected readonly log = rxResource({
    params: () => (this.auth.can('AUDIT_READ') ? this.request() : undefined),
    stream: ({ params }) => this.api.auditLog(params.kind, params.id, params.page),
  });

  private readonly usesCatalog = computed(
    () => this.log.hasValue() && this.log.value().items.some((entry: AuditLogEntry) => entry.changes.some((it) => ['grade', 'grades', 'subjects', 'prices'].includes(it.field))),
  );
  private readonly options = rxResource({
    params: () => (this.usesCatalog() ? this.i18n.language() : undefined),
    stream: () => forkJoin({ grades: this.api.catalogOptions('grades'), subjects: this.api.catalogOptions('subjects') }),
  });

  protected label(change: AuditChange): string {
    const key = FIELDS[change.field];
    return key ? this.i18n.t(key) : change.field;
  }

  protected isList(change: AuditChange): boolean {
    return change.added.length > 0 || change.removed.length > 0;
  }

  /** Values are stored as codes, so they can be shown in either language. */
  protected show(field: string, value: string | null): string {
    if (value === null || value === '') return '–';
    if (value === 'true' || value === 'false') return this.i18n.t(value === 'true' ? 'yes' : 'no');
    const options = this.options.hasValue() ? this.options.value() : { grades: [], subjects: [] };
    const name = (list: CatalogOption[], code: string) => list.find((it) => it.code === code)?.name ?? code;
    switch (field) {
      case 'grade':
      case 'grades':
        return name(options.grades, value);
      case 'subjects':
        return name(options.subjects, value);
      case 'media':
        return this.i18n.t(value === 'VIDEO' ? 'video' : 'image');
      case 'reviewRequestedAt':
        return this.i18n.dateTime(value);
      case 'prices': {
        const [grade, place, ...prices] = value.split(' ');
        return `${name(options.grades, grade)}, ${this.code('place', place)}: ${prices.join(' / ')}`;
      }
      case 'placeDetails': {
        const [place] = value.split(' ', 1);
        const details = value.slice(place.length + 1);
        return `${this.code('place', place)}: ${place === 'STUDENT_HOME' ? `${this.i18n.t('upTo')} ${details} ${this.i18n.t('km')}` : details}`;
      }
      default:
        return CODES[field] ? this.code(CODES[field], value) : value;
    }
  }

  private code(group: string, value: string): string {
    return this.i18n.t(`${group}.${value}` as TextKey) ?? value;
  }
}
