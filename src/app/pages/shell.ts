import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Auth } from '../core/auth';
import { Avatar } from '../core/avatar';
import { I18n } from '../core/i18n';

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
              <a routerLink="/users" [queryParams]="{ status: 'PENDING_APPROVAL' }" [class.active]="section() === 'pending'" [attr.aria-current]="section() === 'pending' ? 'page' : null"><i class="bi bi-person-check" aria-hidden="true"></i>{{ i18n.t('pendingApproval') }}</a>
            }
            @if (auth.can('ROLE_READ')) {
              <a routerLink="/roles" routerLinkActive="active" ariaCurrentWhenActive="page"><i class="bi bi-shield-lock" aria-hidden="true"></i>{{ i18n.t('rolesAndPermissions') }}</a>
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
  /** Two links lead to /users, so which one is current depends on the status filter, whatever else is filtered. */
  protected readonly section = computed(() => {
    const { root, queryParams } = this.router.parseUrl(this.url());
    if (root.children['primary']?.segments[0]?.path !== 'users') return null;
    return queryParams['status'] === 'PENDING_APPROVAL' ? 'pending' : 'users';
  });

  protected readonly auth = inject(Auth);
  protected readonly i18n = inject(I18n);
  /** Only matters on small screens, where the menu is collapsed. */
  protected readonly menuOpen = signal(false);
}
