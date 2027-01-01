import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { CatalogOption, Parent } from '../core/models';
import { OptionNamePipe } from '../core/option-name.pipe';
import { TextKeyPipe } from '../core/text-key.pipe';

/** Parents with their children. With `own`, as a teacher or center sees them. Only teachers can call the parents. */
@Component({
  selector: 'app-parents-table',
  imports: [OptionNamePipe, RouterLink, TextKeyPipe],
  template: `
    <table class="table table-stack align-middle mb-0">
      <thead>
        <tr>
          <th scope="col">{{ i18n.t('parent') }}</th>
          @if (showsPhone()) { <th scope="col">{{ i18n.t('phone') }}</th> }
          @if (!own()) { <th scope="col">{{ i18n.t('status') }}</th> }
          <th scope="col">{{ i18n.t('children') }}</th>
        </tr>
      </thead>
      <tbody>
        @for (parent of parents(); track parent.id) {
          <tr>
            <td>
              @if (own()) { <bdi class="fw-medium" [class.text-secondary]="!parent.fullName">{{ parent.fullName ?? i18n.t('noName') }}</bdi> }
              @else if (auth.can('USER_READ')) { <a class="row-link fw-medium" [routerLink]="['/users', parent.id]"><bdi>{{ parent.fullName ?? i18n.t(parent.invited ? 'notSignedUp' : 'noName') }}</bdi></a> }
              @else { <bdi class="fw-medium">{{ parent.fullName ?? i18n.t(parent.invited ? 'notSignedUp' : 'noName') }}</bdi> }
              @if (parent.relation) { <div class="small text-secondary">{{ i18n.t('relation.' + parent.relation | textKey) }}</div> }
            </td>
            @if (showsPhone()) { <td [attr.data-label]="i18n.t('phone')">@if (parent.phone) { <a [href]="'tel:' + parent.phone"><bdi dir="ltr">{{ parent.phone }}</bdi></a> } @else { – }</td> }
            @if (!own()) {
              @let status = parent.invited && parent.status === 'ACTIVE' ? 'INVITED' : parent.status;
              <td [attr.data-label]="i18n.t('status')"><span class="status" [attr.data-status]="status">{{ i18n.t('status.' + status | textKey) }}</span></td>
            }
            <td [attr.data-label]="i18n.t('children')">
              @for (child of parent.children; track child.id) {
                <div>
                  @if (!own()) { <a [routerLink]="['/children', child.id]"><bdi>{{ child.fullName }}</bdi></a> }
                  @else if (auth.hasRole('CENTER')) { <a [routerLink]="['/my-students', 'CHILD', child.id]"><bdi>{{ child.fullName }}</bdi></a> }
                  @else { <bdi>{{ child.fullName }}</bdi> }
                  <span class="small text-secondary ms-1">· {{ child.grade | optionName: grades() }}</span>
                </div>
              }
            </td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
export class ParentsTable {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  readonly parents = input.required<Parent[]>();
  readonly grades = input<CatalogOption[]>();
  readonly own = input(false);
  protected readonly showsPhone = computed(() => !this.own() || this.auth.hasRole('TEACHER'));
}
