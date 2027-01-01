import { Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { BOOKING_STATUSES } from '../core/models';
import { Pager } from '../core/pager';
import { TextKeyPipe } from '../core/text-key.pipe';
import { BookingDialog } from './booking-dialog';

/** What parents booked with all teachers, or with the teacher who is signed in. A teacher can also answer them and mark cash. */
@Component({
  selector: 'app-bookings',
  imports: [BookingDialog, LoadState, Pager, RouterLink, TextKeyPipe],
  template: `
    <header class="mb-4">
      <h1 class="h3 mb-1">{{ i18n.t('bookings') }}</h1>
      <p class="text-secondary mb-0">{{ i18n.t(mine() ? 'myBookingsHint' : 'bookingsHint') }}</p>
    </header>
    <div class="card">
      <div class="d-flex flex-wrap gap-3 p-3 border-bottom">
        <select class="form-select role-filter" (change)="filter({ status: selected($event) })" [attr.aria-label]="i18n.t('status')">
          <option value="" [selected]="!status()">{{ i18n.t('allStatuses') }}</option>
          @for (option of statuses; track option) { <option [value]="option" [selected]="option === status()">{{ i18n.t('booking.' + option | textKey) }}</option> }
        </select>
        <div class="search flex-grow-1">
          <i class="bi bi-search" aria-hidden="true"></i>
          <input type="search" class="form-control" [value]="q() ?? ''" (input)="searchLater($event)" [placeholder]="i18n.t(mine() ? 'searchMyBookings' : 'searchPeople')" [attr.aria-label]="i18n.t(mine() ? 'searchMyBookings' : 'searchPeople')" dir="auto" />
        </div>
      </div>
      @if (teacher() || parent()) {
        <div class="d-flex flex-wrap align-items-center gap-2 px-3 py-2 border-bottom">
          <span>{{ i18n.t(teacher() ? 'onlyOneTeacher' : 'onlyOneParent') }} <bdi class="fw-medium">{{ person.hasValue() ? person.value().fullName : '' }}</bdi></span>
          <button class="btn btn-sm btn-outline-secondary" (click)="filter({ teacher: null, parent: null })">{{ i18n.t('showAll') }}</button>
        </div>
      }
      @if (bookings.error()) {
        <app-load-state [error]="bookings.error()" (retry)="bookings.reload()" />
      } @else if (shown(); as result) {
        @if (result.totalItems === 0) {
          <div class="empty">
            <i class="bi bi-calendar-check" aria-hidden="true"></i>
            <h2 class="h5 mb-0">{{ i18n.t(filtered() ? 'noResults' : 'noBookings') }}</h2>
            @if (filtered()) { <button class="btn btn-outline-secondary" (click)="filter({ q: null, status: null, teacher: null, parent: null })">{{ i18n.t('clearFilters') }}</button> }
          </div>
        } @else {
          <div class="table-responsive" [class.refreshing]="bookings.isLoading()" [attr.aria-busy]="bookings.isLoading()">
            <table class="table table-stack stack-pairs align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">{{ i18n.t('student') }}</th>
                  @if (!mine()) { <th scope="col">{{ i18n.t('role.TEACHER') }}</th> }
                  <th scope="col">{{ i18n.t('parent') }}</th>
                  <th scope="col">{{ i18n.t('group') }}</th>
                  <th scope="col">{{ i18n.t('total') }}</th>
                  <th scope="col">{{ i18n.t('paidAmount') }}</th>
                  <th scope="col">{{ i18n.t('status') }}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (it of result.items; track it.id) {
                  <tr>
                    <td><button class="btn btn-link p-0 fw-medium text-start" (click)="dialog.open(it.id)"><bdi>{{ it.student.fullName }}</bdi></button><div class="small text-secondary">{{ i18n.date(it.createdAt) }}</div></td>
                    @if (!mine()) { <td [attr.data-label]="i18n.t('role.TEACHER')"><a [routerLink]="['/users', it.teacher.id]"><bdi>{{ it.teacher.fullName }}</bdi></a></td> }
                    <td [attr.data-label]="i18n.t('parent')">@if (mine()) { <bdi>{{ it.parent.fullName || i18n.t('noName') }}</bdi> } @else { <a [routerLink]="['/users', it.parent.id]"><bdi>{{ it.parent.fullName || i18n.t('noName') }}</bdi></a> }</td>
                    <td [attr.data-label]="i18n.t('group')">@if (it.group; as group) { <bdi>{{ group.name }}</bdi> } @else { {{ i18n.t('groupNotChosen') }} }<div class="small text-secondary">{{ i18n.t('length.' + it.length | textKey) }}</div></td>
                    <td class="text-nowrap" [attr.data-label]="i18n.t('total')">{{ i18n.number(it.total) }} {{ i18n.t('egp') }}<div class="small text-secondary">{{ it.sessions }} × {{ i18n.number(it.price) }}</div></td>
                    <td class="text-nowrap" [attr.data-label]="i18n.t('paidAmount')">{{ i18n.number(it.paid) }} {{ i18n.t('egp') }}@if (it.late) { <div class="small text-danger">{{ i18n.t('payment.LATE') }}</div> }</td>
                    <td [attr.data-label]="i18n.t('status')"><span class="status" [attr.data-status]="it.status">{{ i18n.t('booking.' + it.status | textKey) }}</span></td>
                    <td class="text-end"><button class="btn btn-sm btn-outline-secondary" [attr.aria-label]="i18n.t('details') + ': ' + it.student.fullName" (click)="dialog.open(it.id)">{{ i18n.t('details') }}</button></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="pageNumber()" [totalPages]="result.totalPages" [total]="result.totalItems" [size]="result.size" (go)="goTo($event)" (sizeChange)="resize($event)" />
        }
      } @else { <app-load-state /> }
    </div>
    <app-booking-dialog #dialog [mine]="mine()" (changed)="bookings.reload()" />
  `,
})
export class BookingsPage extends ListPage {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);

  /** From the route, for a teacher: only their own. */
  readonly mine = input(false, { transform: booleanAttribute });
  readonly status = input<string>();
  /** The id of one. The same goes for the one below. */
  readonly teacher = input<string>();
  readonly parent = input<string>();
  protected readonly statuses = BOOKING_STATUSES;
  protected readonly filtered = computed(() => !!(this.q() || this.status() || this.teacher() || this.parent()));
  protected readonly person = rxResource({ params: () => this.teacher() ?? this.parent(), stream: ({ params }) => this.api.user(params) });
  protected readonly bookings = rxResource({
    params: () => ({ mine: this.mine(), filter: { search: this.q(), status: this.status(), teacherId: this.teacher(), userId: this.parent(), page: this.pageNumber(), size: this.size() } }),
    stream: ({ params }) => this.api.bookings(params.filter, params.mine),
  });
  protected readonly shown = this.keepRows(this.bookings);

  protected selected(event: Event): string | null {
    return (event.target as HTMLSelectElement).value || null;
  }
}
