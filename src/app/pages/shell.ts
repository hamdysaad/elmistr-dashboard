import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Auth } from '../core/auth';
import { Avatar } from '../core/avatar';
import { I18n, TextKey } from '../core/i18n';
import { Permission } from '../core/models';

/** What the Settings menu contains. Each also needs a route. */
const SETTINGS: { name: TextKey; link: string; icon: string; permission: Permission }[] = [
  { name: 'otp', link: '/settings/otp', icon: 'bi-key', permission: 'CODE_PROVIDER_READ' },
  { name: 'plans', link: '/settings/plans', icon: 'bi-layers', permission: 'PLAN_READ' },
  { name: 'paymentGateways', link: '/settings/payments', icon: 'bi-credit-card', permission: 'PAYMENT_GATEWAY_READ' },
  { name: 'appsAndGeneral', link: '/settings/apps', icon: 'bi-phone', permission: 'APP_CONFIG_READ' },
];

@Component({
  selector: 'app-shell',
  imports: [Avatar, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="shell">
      <aside>
        <div class="brand">
          <img src="logo.png" alt="" width="50" height="30" />
          <span>{{ i18n.t('appName') }}</span>
          <button class="menu-button" [attr.aria-label]="i18n.t('menu')" [attr.aria-expanded]="menuOpen()" (click)="menuOpen.set(!menuOpen())">
            <i class="bi" [class.bi-list]="!menuOpen()" [class.bi-x-lg]="menuOpen()" aria-hidden="true"></i>
          </button>
        </div>
        <div class="menu" [class.open]="menuOpen()">
          <nav (click)="menuOpen.set(false)">
            @if (auth.can('USER_READ')) {
              <a routerLink="/users" [class.active]="section() === 'users'" [attr.aria-current]="section() === 'users' ? 'page' : null"><i class="bi bi-people" aria-hidden="true"></i>{{ i18n.t('users') }}</a>
              <a routerLink="/users" [queryParams]="{ awaiting: true, sort: 'reviewRequestedAt' }" [class.active]="section() === 'pending'" [attr.aria-current]="section() === 'pending' ? 'page' : null"><i class="bi bi-person-check" aria-hidden="true"></i>{{ i18n.t('teachersToReview') }}</a>
              <a routerLink="/teachers-map" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-geo-alt" aria-hidden="true"></i>{{ i18n.t('teachersMap') }}</a>
            }
            @if (auth.can('CHILD_READ')) {
              <a routerLink="/parents" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-person-hearts" aria-hidden="true"></i>{{ i18n.t('parents') }}</a>
              <a routerLink="/children" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-backpack2" aria-hidden="true"></i>{{ i18n.t('children') }}</a>
            }
            @if (auth.can('CENTER_READ')) {
              <a routerLink="/centers" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-building" aria-hidden="true"></i>{{ i18n.t('centers') }}</a>
            }
            @if (auth.can('USER_READ')) {
              <a routerLink="/groups" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-collection" aria-hidden="true"></i>{{ i18n.t('groups') }}</a>
              <a routerLink="/sessions" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-clock-history" aria-hidden="true"></i>{{ i18n.t('sessions') }}</a>
            }
            @if (auth.can('BOOKING_READ')) {
              <a routerLink="/bookings" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-calendar-check" aria-hidden="true"></i>{{ i18n.t('bookings') }}</a>
              <a routerLink="/payments" [class.active]="onPayments()" [attr.aria-current]="onPayments() ? 'page' : null"><i class="bi bi-cash-coin" aria-hidden="true"></i>{{ i18n.t('payments') }}</a>
            }
            @if (auth.can('PAYOUT_ACCOUNT_READ')) {
              <a routerLink="/payout-accounts" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-wallet2" aria-hidden="true"></i>{{ i18n.t('payoutAccounts') }}</a>
            }
            @if (auth.can('PLAN_READ')) {
              <a routerLink="/subscriptions" [class.active]="onSubscriptions()" [attr.aria-current]="onSubscriptions() ? 'page' : null"><i class="bi bi-stars" aria-hidden="true"></i>{{ i18n.t('subscriptions') }}</a>
            }
            @if (auth.can('GRADE_READ')) {
              <a routerLink="/grades" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-mortarboard" aria-hidden="true"></i>{{ i18n.t('grades') }}</a>
            }
            @if (auth.can('SUBJECT_READ')) {
              <a routerLink="/subjects" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-book" aria-hidden="true"></i>{{ i18n.t('subjects') }}</a>
            }
            @if (auth.can('ROLE_READ')) {
              <a routerLink="/roles" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-shield-lock" aria-hidden="true"></i>{{ i18n.t('rolesAndPermissions') }}</a>
            }
            @if (auth.can('RECORD_RESTORE')) {
              <a routerLink="/deleted" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-trash3" aria-hidden="true"></i>{{ i18n.t('deletedRecords') }}</a>
            }
            @if (settings().length) {
              <!-- Opening it must not close the menu of a small screen, as a link does. -->
              <button [attr.aria-expanded]="settingsOpen()" aria-controls="settings-menu" (click)="$event.stopPropagation(); settingsOpen.set(!settingsOpen())">
                <i class="bi bi-gear" aria-hidden="true"></i>{{ i18n.t('settings') }}
                <i class="bi ms-auto" [class.bi-chevron-down]="!settingsOpen()" [class.bi-chevron-up]="settingsOpen()" aria-hidden="true"></i>
              </button>
              <div id="settings-menu" class="submenu" [hidden]="!settingsOpen()">
                @for (item of settings(); track item.link) {
                  <a [routerLink]="item.link" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi" [class]="item.icon" aria-hidden="true"></i>{{ i18n.t(item.name) }}</a>
                }
              </div>
            }
            @if (auth.can('MY_CENTER_READ')) {
              <a routerLink="/my-center" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-building" aria-hidden="true"></i>{{ i18n.t('myCenter') }}</a>
              <a routerLink="/my-seasons" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-calendar3" aria-hidden="true"></i>{{ i18n.t('mySeasons') }}</a>
              <a routerLink="/my-groups" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-collection" aria-hidden="true"></i>{{ i18n.t('groups') }}</a>
              <a routerLink="/my-sessions" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-clock-history" aria-hidden="true"></i>{{ i18n.t('sessions') }}</a>
              <a routerLink="/my-teachers" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-person-video3" aria-hidden="true"></i>{{ i18n.t('myTeachers') }}</a>
            }
            @if (auth.can('MY_STUDENTS_READ')) {
              <a routerLink="/my-students" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-people" aria-hidden="true"></i>{{ i18n.t('myStudents') }}</a>
              <a routerLink="/my-parents" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-person-hearts" aria-hidden="true"></i>{{ i18n.t('myParents') }}</a>
            }
            @if (auth.can('MY_SEASONS_READ')) {
              <a routerLink="/teaching/groups" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-collection" aria-hidden="true"></i>{{ i18n.t('groups') }}</a>
            }
            @if (auth.can('MY_SESSIONS_READ')) {
              <a routerLink="/teaching/sessions" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-clock-history" aria-hidden="true"></i>{{ i18n.t('sessions') }}</a>
            }
            @if (auth.can('MY_EARNINGS_READ')) {
              <a routerLink="/teaching/bookings" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-calendar-check" aria-hidden="true"></i>{{ i18n.t('bookings') }}</a>
            }
            <a routerLink="/account" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-person-gear" aria-hidden="true"></i>{{ i18n.t('myAccount') }}</a>
          </nav>
          <div class="who">
            <div class="d-flex align-items-center gap-2 mb-2">
              <app-avatar [name]="auth.user()?.fullName ?? ''" />
              <span class="text-truncate"><bdi>{{ auth.user()?.fullName }}</bdi></span>
            </div>
            <button (click)="i18n.toggle()"><i class="bi bi-translate" aria-hidden="true"></i>{{ i18n.language() === 'ar' ? 'English' : 'العربية' }}</button>
            <button (click)="auth.signOut()"><i class="bi bi-box-arrow-right flip-rtl" aria-hidden="true"></i>{{ i18n.t('signOut') }}</button>
          </div>
        </div>
      </aside>
      <main><router-outlet /></main>
    </div>
  `,
})
export class Shell {
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );
  /** The online payments are a tab of them, with its own address. */
  protected readonly onPayments = computed(() => /^\/(online-)?payments/.test(this.url()));
  /** The same goes for what was bought in the stores. */
  protected readonly onSubscriptions = computed(() => /^\/(subscriptions|store-purchases)/.test(this.url()));
  /** Two links lead to /users, so which one is current depends on the review filter, whatever else is filtered. */
  protected readonly section = computed(() => {
    const { root, queryParams } = this.router.parseUrl(this.url());
    if (root.children['primary']?.segments[0]?.path !== 'users') return null;
    return queryParams['awaiting'] ? 'pending' : 'users';
  });

  protected readonly auth = inject(Auth);
  protected readonly i18n = inject(I18n);
  /** Only matters on small screens, where the menu is collapsed. */
  protected readonly menuOpen = signal(false);

  protected readonly settings = computed(() => SETTINGS.filter((item) => this.auth.can(item.permission)));
  /** Open at first on a settings page, so the current page is in sight. */
  protected readonly settingsOpen = linkedSignal(() => this.url().startsWith('/settings'));
}
