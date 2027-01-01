import { Component, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { Avatar } from '../core/avatar';
import { BackLink } from '../core/back-link';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { OptionNamePipe } from '../core/option-name.pipe';
import { TextKeyPipe } from '../core/text-key.pipe';
import { AttendanceCard } from './attendance-card';
import { MembershipsCard } from './memberships-card';
import { AuditDetails } from './audit-details';
import { AuditLogCard } from './audit-log-card';
import { StudyGroupsCard } from './study-groups-card';

/** Everything about one child, and how to reach the user who manages them. */
@Component({
  selector: 'app-child',
  imports: [AttendanceCard, AuditDetails, AuditLogCard, Avatar, BackLink, LoadState, MembershipsCard, OptionNamePipe, RouterLink, StudyGroupsCard, TextKeyPipe],
  template: `
    <app-back-link list="/children">{{ i18n.t('children') }}</app-back-link>
    @if (loaded.hasValue()) {
      @let child = loaded.value();
      @let user = child.user;
      @let shownStatus = user.invited && user.status === 'ACTIVE' ? 'INVITED' : user.status;
      <header class="d-flex align-items-center gap-3 mb-4">
        <app-avatar [name]="child.firstName + ' ' + child.lastName" />
        <h1 class="h3 mb-0"><bdi>{{ child.firstName }} {{ child.lastName }}</bdi></h1>
      </header>
      <div class="vstack gap-4">
        <section class="card p-4">
          <h2 class="h5 mb-3">{{ i18n.t('details') }}</h2>
          <dl class="details">
            <div><dt>{{ i18n.t('grade') }}</dt><dd>{{ child.grade | optionName: (grades.hasValue() ? grades.value() : undefined) }}</dd></div>
            <div><dt>{{ i18n.t('schoolType') }}</dt><dd>@if (child.schoolType) { {{ i18n.t('schoolType.' + child.schoolType | textKey) }} } @else { – }</dd></div>
            <div><dt>{{ i18n.t('school') }}</dt><dd><bdi>{{ child.school ?? '–' }}</bdi></dd></div>
            @if (!auth.can('AUDIT_READ')) {
              <div><dt>{{ i18n.t('added') }}</dt><dd>{{ i18n.date(child.createdAt) }}</dd></div>
              <div><dt>{{ i18n.t('lastChanged') }}</dt><dd>{{ i18n.date(child.updatedAt) }}</dd></div>
            }
          </dl>
          <app-audit-details class="d-block mt-3" kind="CHILD" [id]="child.id" [version]="child" />
        </section>
        <section class="card p-4">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <h2 class="h5 mb-0">{{ i18n.t('parent') }}</h2>
            <a class="btn btn-sm btn-outline-secondary" [routerLink]="['/users', user.id]">{{ i18n.t('openUser') }}</a>
          </div>
          <dl class="details">
            <div><dt>{{ i18n.t('name') }}</dt><dd><bdi>{{ user.fullName || i18n.t(user.invited ? 'notSignedUp' : 'noName') }}</bdi></dd></div>
            <div><dt>{{ i18n.t('relation') }}</dt><dd>{{ user.relation ? i18n.t('relation.' + user.relation | textKey) : '–' }}</dd></div>
            <div><dt>{{ i18n.t('phone') }}</dt><dd><bdi dir="ltr">{{ user.phone ?? '–' }}</bdi></dd></div>
            <div><dt>{{ i18n.t('email') }}</dt><dd><bdi>{{ user.email ?? '–' }}</bdi></dd></div>
            <div><dt>{{ i18n.t('status') }}</dt><dd><span class="status" [attr.data-status]="shownStatus">{{ i18n.t('status.' + shownStatus | textKey) }}</span></dd></div>
          </dl>
        </section>
        @if (auth.can('MEMBERSHIP_READ')) {
          <app-study-groups-card #groups kind="CHILD" [grades]="grades.hasValue() ? grades.value() : undefined" [id]="child.id" />
          <app-attendance-card kind="CHILD" [id]="child.id" />
          <app-memberships-card of="children" [id]="child.id" [editable]="auth.can('MEMBERSHIP_UPDATE')" (changed)="groups.reload()" />
        }
        <app-audit-log-card kind="CHILD" [id]="child.id" />
      </div>
    } @else {
      <div class="card"><app-load-state [error]="loaded.error()" (retry)="loaded.reload()" /></div>
    }
  `,
})
export class ChildPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);
  readonly id = input.required<string>();

  protected readonly loaded = rxResource({ params: () => this.id(), stream: ({ params }) => this.api.child(params) });
  protected readonly grades = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('grades') });
}
