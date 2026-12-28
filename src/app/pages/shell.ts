import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';

@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="shell">
      <aside>
        <div class="brand"><img src="logo.png" alt="" width="50" height="30" />{{ i18n.t('appName') }}</div>
        <nav>
          @if (auth.can('USER_READ')) {
            <a routerLink="/users" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">{{ i18n.t('users') }}</a>
            <a routerLink="/users" [queryParams]="{ status: 'PENDING_APPROVAL' }" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">{{ i18n.t('pendingApproval') }}</a>
          }
          @if (auth.can('ROLE_READ')) {
            <a routerLink="/roles" routerLinkActive="active" ariaCurrentWhenActive="page">{{ i18n.t('rolesAndPermissions') }}</a>
          }
          <a routerLink="/account" routerLinkActive="active" ariaCurrentWhenActive="page">{{ i18n.t('myAccount') }}</a>
        </nav>
        <div class="who">
          <span><bdi>{{ auth.user()?.fullName }}</bdi></span>
          <button class="link" (click)="i18n.toggle()">{{ i18n.language() === 'ar' ? 'English' : 'العربية' }}</button>
          <button class="link" (click)="auth.signOut()">{{ i18n.t('signOut') }}</button>
        </div>
      </aside>
      <main><router-outlet /></main>
    </div>
  `,
})
export class Shell {
  protected readonly auth = inject(Auth);
  protected readonly i18n = inject(I18n);
}
