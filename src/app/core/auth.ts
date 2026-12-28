import { HttpClient, HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, firstValueFrom, from, switchMap, throwError } from 'rxjs';
import { I18n } from './i18n';
import { AuthResponse, Permission, User } from './models';

const REFRESH_KEY = 'elmistr.refreshToken';

/**
 * The access token stays in memory. The refresh token is in sessionStorage, not localStorage, because it
 * works only once: tabs sharing one would look like a stolen token to the backend and all be signed out.
 */
@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private refreshing: Promise<void> | null = null;

  accessToken: string | null = null;
  readonly user = signal<User | null>(null);
  readonly isSuperAdmin = computed(() => this.user()?.roles.includes('SUPER_ADMIN') ?? false);
  readonly homeUrl = computed(() => (this.can('USER_READ') ? '/users' : '/roles'));

  can(permission: Permission): boolean {
    return this.user()?.permissions.includes(permission) ?? false;
  }

  /** Returns false when the account is valid but has nothing to do in this panel. */
  async signIn(identifier: string, password: string): Promise<boolean> {
    this.accept(await firstValueFrom(this.http.post<AuthResponse>('/api/auth/login', { identifier, password })));
    if (this.can('USER_READ') || this.can('ROLE_READ')) return true;
    this.revokeAndForget();
    return false;
  }

  signOut(): void {
    this.revokeAndForget();
    void this.router.navigateByUrl('/login');
  }

  /** Keeps the session when the page is reloaded. */
  async restore(): Promise<void> {
    if (!sessionStorage.getItem(REFRESH_KEY)) return;
    await this.refresh().catch(() => undefined);
  }

  /** Requests that fail together share one refresh, because the token works only once. */
  refresh(): Promise<void> {
    this.refreshing ??= this.doRefresh().finally(() => (this.refreshing = null));
    return this.refreshing;
  }

  private async doRefresh(): Promise<void> {
    const refreshToken = sessionStorage.getItem(REFRESH_KEY);
    try {
      this.accept(await firstValueFrom(this.http.post<AuthResponse>('/api/auth/refresh', { refreshToken })));
    } catch (error) {
      // Only a refusal ends the session. A network problem may pass.
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      if (status >= 400 && status < 500) {
        this.forget();
        void this.router.navigateByUrl('/login');
      }
      throw error;
    }
  }

  private accept(response: AuthResponse): void {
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
