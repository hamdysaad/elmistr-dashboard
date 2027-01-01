import { HttpClient, HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, firstValueFrom, from, switchMap, throwError } from 'rxjs';
import { I18n } from './i18n';
import { ListMemory } from './list-memory';
import { appliesTo, AuthResponse, BaseResponse, isPrivileged, Permission, RoleName, User } from './models';

const REFRESH_KEY = 'elmistr.refreshToken';

/** How long to wait before trying again, when the server cannot be reached while the page loads. */
const RETRY_AFTER_MS = [500, 1000, 2000, 4000];

/** What the server answers when the session has ended. Anything else, such as too many requests or a restart, passes. */
const REFUSED = [400, 401, 403];

interface Renewed {
  old: string | null;
  accessToken: string;
  refreshToken: string;
}

/** An account needs one of these permissions to use the dashboard. The first one it has is its home page. */
const HOME_PAGES: [Permission, string][] = [
  ['USER_READ', '/users'], ['ROLE_READ', '/roles'], ['GRADE_READ', '/grades'], ['SUBJECT_READ', '/subjects'],
  ['CENTER_READ', '/centers'], ['CHILD_READ', '/children'], ['RECORD_RESTORE', '/deleted'], ['CODE_PROVIDER_READ', '/settings/otp'],
  ['PLAN_READ', '/settings/plans'], ['PAYMENT_GATEWAY_READ', '/settings/payments'], ['APP_CONFIG_READ', '/settings/apps'], ['BOOKING_READ', '/bookings'], ['PAYOUT_ACCOUNT_READ', '/payout-accounts'],
];
const OWN_HOME_PAGES: [Permission, string][] = [['MY_CENTER_READ', '/my-center'], ['MY_STUDENTS_READ', '/my-students']];

/**
 * The access token stays in memory. The refresh token is in sessionStorage, not localStorage, because it
 * works only once: tabs sharing one would look like a stolen token to the backend and all be signed out.
 * A duplicated tab does start with the same one, so tabs tell each other what they renewed.
 */
@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly lists = inject(ListMemory);
  private readonly otherTabs = new BroadcastChannel('elmistr.session');
  private refreshing: Promise<void> | null = null;

  accessToken: string | null = null;
  readonly user = signal<User | null>(null);
  readonly isSuperAdmin = computed(() => this.user()?.roles.includes('SUPER_ADMIN') ?? false);
  private readonly ownHome = computed(
    () => HOME_PAGES.find(([permission]) => this.can(permission))?.[1] ?? OWN_HOME_PAGES.find(([permission]) => this.can(permission))?.[1],
  );
  readonly homeUrl = computed(() => this.ownHome() ?? '/account');

  constructor() {
    this.otherTabs.onmessage = ({ data }: MessageEvent<Renewed>) => {
      if (!data.old || data.old !== sessionStorage.getItem(REFRESH_KEY)) return;
      this.accessToken = data.accessToken;
      sessionStorage.setItem(REFRESH_KEY, data.refreshToken);
    };
    inject(DestroyRef).onDestroy(() => this.otherTabs.close());
  }

  can(permission: Permission): boolean {
    const user = this.user();
    return !!user && user.permissions.includes(permission) && user.roles.some((role) => appliesTo(permission, role));
  }

  hasRole(...roles: RoleName[]): boolean {
    return roles.some((role) => this.user()?.roles.includes(role));
  }

  isMe(user: User): boolean {
    return user.id === this.user()?.id;
  }

  /** The backend enforces the same rules. These only avoid showing buttons that would fail. */
  canManage(user: User): boolean {
    return this.isSuperAdmin() || !isPrivileged(user.roles);
  }

  /** Everyone may change themselves, but only a super admin changes other admins. */
  canWith(permission: Permission, user: User): boolean {
    return this.can(permission) && (this.isMe(user) || this.canManage(user));
  }

  canEdit(user: User): boolean {
    if (this.isMe(user)) return this.can('USER_UPDATE');
    return this.canManage(user) && (this.can('USER_UPDATE') || this.can('USER_ROLE_ASSIGN'));
  }

  canChangeStatus(user: User): boolean {
    return !this.isMe(user) && this.canManage(user) && this.can('USER_STATUS_UPDATE');
  }

  /** Returns false when the account is valid but has nothing to do in this dashboard. */
  async signIn(identifier: string, password: string): Promise<boolean> {
    this.accept(await firstValueFrom(this.http.post<BaseResponse<AuthResponse>>('/api/auth/login', { identifier, password })));
    if (this.ownHome()) return true;
    this.revokeAndForget();
    return false;
  }

  signOut(): void {
    this.revokeAndForget();
    void this.router.navigateByUrl('/login');
  }

  /** Keeps the session when the page is reloaded. */
  async restore(): Promise<void> {
    for (const wait of [...RETRY_AFTER_MS, null]) {
      if (!sessionStorage.getItem(REFRESH_KEY)) return;
      try {
        return await this.refresh();
      } catch {
        // A refusal has removed the token. Otherwise the session may still be fine, so do not ask for the password yet.
        if (wait !== null && sessionStorage.getItem(REFRESH_KEY)) await new Promise((resolve) => setTimeout(resolve, wait));
      }
    }
  }

  /** Requests that fail together share one refresh, because the token works only once. */
  refresh(): Promise<void> {
    this.refreshing ??= this.doRefresh().finally(() => (this.refreshing = null));
    return this.refreshing;
  }

  private async doRefresh(): Promise<void> {
    const refreshToken = sessionStorage.getItem(REFRESH_KEY);
    try {
      const response = await firstValueFrom(this.http.post<BaseResponse<AuthResponse>>('/api/auth/refresh', { refreshToken }));
      this.accept(response);
      const { accessToken, refreshToken: next } = response.data.tokens!;
      this.otherTabs.postMessage({ old: refreshToken, accessToken, refreshToken: next } satisfies Renewed);
    } catch (error) {
      if (error instanceof HttpErrorResponse && REFUSED.includes(error.status)) {
        this.forget();
        void this.router.navigateByUrl('/login');
      }
      throw error;
    }
  }

  private accept({ data: response }: BaseResponse<AuthResponse>): void {
    if (!response.tokens) throw new Error('The account cannot sign in yet');
    this.accessToken = response.tokens.accessToken;
    sessionStorage.setItem(REFRESH_KEY, response.tokens.refreshToken);
    this.user.set(response.user);
  }

  private revokeAndForget(): void {
    const refreshToken = sessionStorage.getItem(REFRESH_KEY);
    this.forget();
    if (refreshToken) this.http.post('/api/auth/logout', { refreshToken }).subscribe({ error: () => undefined });
  }

  private forget(): void {
    this.accessToken = null;
    sessionStorage.removeItem(REFRESH_KEY);
    this.lists.clear();
    this.user.set(null);
  }
}

/** Adds the language and token to requests, and renews an expired token once. */
export const apiInterceptor: HttpInterceptorFn = (request, next) => {
  const language = inject(I18n).language();
  const localized = request.clone({ setHeaders: { 'Accept-Language': language } });
  if (request.url.startsWith('/api/auth/')) return next(localized);

  const auth = inject(Auth);
  const withToken = (req: HttpRequest<unknown>) =>
    auth.accessToken ? req.clone({ setHeaders: { Authorization: `Bearer ${auth.accessToken}` } }) : req;
  const sentToken = auth.accessToken;

  return next(withToken(localized)).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) return throwError(() => error);
      // Another request may have renewed the token while this one was on its way.
      const renewed = auth.accessToken !== sentToken ? Promise.resolve() : auth.refresh();
      return from(renewed).pipe(switchMap(() => next(withToken(localized))));
    }),
  );
};

export const signedIn: CanActivateFn = () => (inject(Auth).user() ? true : inject(Router).parseUrl('/login'));

export const signedOut: CanActivateFn = () => {
  const auth = inject(Auth);
  return auth.user() ? inject(Router).parseUrl(auth.homeUrl()) : true;
};

export const requires = (permission: Permission): CanActivateFn => () =>
  inject(Auth).can(permission) ? true : inject(Router).parseUrl('/account');
