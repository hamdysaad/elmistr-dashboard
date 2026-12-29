import { Component, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { AuditedKind } from '../core/models';

/** Who added something and who last changed it. Shows nothing to those who may not see it. */
@Component({
  selector: 'app-audit-details',
  imports: [RouterLink],
  template: `
    @if (audit.hasValue()) {
      <dl class="details">
        @for (event of events(audit.value()); track event.label) {
          <div>
            <dt>{{ i18n.t(event.label) }}</dt>
            <dd>
              @if (event.person; as person) {
                @if (links() && auth.can('USER_READ')) { <a [routerLink]="['/users', person.id]"><bdi>{{ person.fullName }}</bdi></a> } @else { <bdi>{{ person.fullName }}</bdi> }
              } @else { <span class="text-secondary">{{ i18n.t('notRecorded') }}</span> }
              <div class="small text-secondary">{{ i18n.date(event.at) }}</div>
            </dd>
          </div>
        }
      </dl>
    }
  `,
})
export class AuditDetails {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  private readonly api = inject(Api);

  readonly kind = input.required<AuditedKind>();
  readonly id = input.required<number>();
  /** Loads again when this changes, so pass the record itself. */
  readonly version = input<unknown>();
  /** Off in a dialog, where a link would leave a half-filled form. */
  readonly links = input(true);
  readonly changeOnly = input(false);

  protected readonly audit = rxResource({
    params: () => (this.auth.can('AUDIT_READ') ? { kind: this.kind(), id: this.id(), version: this.version() } : undefined),
    stream: ({ params }) => this.api.audit(params.kind, params.id),
  });

  protected events(audit: NonNullable<ReturnType<typeof this.audit.value>>) {
    const changed = { label: 'changedBy' as const, person: audit.updatedBy, at: audit.updatedAt };
    return this.changeOnly() ? [changed] : [{ label: 'addedBy' as const, person: audit.createdBy, at: audit.createdAt }, changed];
  }
}
