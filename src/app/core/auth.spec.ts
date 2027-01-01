import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Auth, apiInterceptor } from './auth';
import { I18n } from './i18n';
import { BaseResponse, Permission } from './models';

const ok = <T>(data: T): BaseResponse<T> => ({ success: true, code: null, message: null, data, errors: {} });
const reply = (n: number, permissions: Permission[] = ['USER_READ']) => ({
  user: { id: '01a2c40f-0000-7000-8000-000000000001', fullName: 'A', roles: ['ADMIN'], permissions },
  tokens: { accessToken: `access-${n}`, refreshToken: `refresh-${n}`, expiresInSeconds: 900 },
});
const unauthorized = { status: 401, statusText: 'Unauthorized' };
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('Auth', () => {
  let auth: Auth;
  let http: HttpClient;
  let server: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', children: [] }]),
      ],
    });
    auth = TestBed.inject(Auth);
    http = TestBed.inject(HttpClient);
    server = TestBed.inject(HttpTestingController);
  });

  afterEach(() => server.verify());

  async function signIn(): Promise<void> {
    const done = auth.signIn('a@b.test', 'password');
    server.expectOne('/api/auth/login').flush(ok(reply(1)));
    expect(await done).toBe(true);
  }

  it('sends the token and chosen language', async () => {
    await signIn();
    TestBed.inject(I18n).language.set('ar');
    http.get('/api/users').subscribe();
    const { headers } = server.expectOne('/api/users').request;
    expect(headers.get('Authorization')).toBe('Bearer access-1');
    expect(headers.get('Accept-Language')).toBe('ar');
  });

  it('renews an expired token once for requests that fail together', async () => {
    await signIn();
    const results = Promise.all([firstValueFrom(http.get('/api/a')), firstValueFrom(http.get('/api/b'))]);
    server.expectOne('/api/a').flush(null, unauthorized);
    server.expectOne('/api/b').flush(null, unauthorized);
    const refresh = server.expectOne('/api/auth/refresh');
    expect(refresh.request.body).toEqual({ refreshToken: 'refresh-1' });
    refresh.flush(ok(reply(2)));
    await settle();
    for (const url of ['/api/a', '/api/b']) {
      const retry = server.expectOne(url);
      expect(retry.request.headers.get('Authorization')).toBe('Bearer access-2');
      retry.flush('ok');
    }
    expect(await results).toEqual(['ok', 'ok']);
  });

  it('ends the session when the refresh is refused but not when the network fails', async () => {
    await signIn();
    const offline = auth.refresh().catch(() => 'failed');
    server.expectOne('/api/auth/refresh').error(new ProgressEvent('error'));
    expect(await offline).toBe('failed');
    expect(auth.user()).not.toBeNull();

    const refused = auth.refresh().catch(() => 'failed');
    server.expectOne('/api/auth/refresh').flush(null, unauthorized);
    await refused;
    expect(auth.user()).toBeNull();
    expect(sessionStorage.length).toBe(0);
  });

  it('stays signed in when the server is busy, limits requests or restarts', async () => {
    await signIn();
    for (const status of [429, 408, 500, 502, 503]) {
      const failed = auth.refresh().catch(() => 'failed');
      server.expectOne('/api/auth/refresh').flush(null, { status, statusText: 'x' });
      expect(await failed).toBe('failed');
      expect(auth.user()).not.toBeNull();
      expect(sessionStorage.getItem('elmistr.refreshToken')).toBe('refresh-1');
    }
  });

  it('tries again when the server cannot be reached while the page loads', async () => {
    vi.useFakeTimers();
    try {
      sessionStorage.setItem('elmistr.refreshToken', 'refresh-1');
      const restored = auth.restore();
      server.expectOne('/api/auth/refresh').error(new ProgressEvent('error'));
      await vi.advanceTimersByTimeAsync(1000);
      server.expectOne('/api/auth/refresh').flush(null, { status: 502, statusText: 'Bad Gateway' });
      await vi.advanceTimersByTimeAsync(2000);
      server.expectOne('/api/auth/refresh').flush(ok(reply(2)));
      await vi.advanceTimersByTimeAsync(0);
      await restored;
      expect(auth.user()).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not try again after a refusal, and gives up at some point without forgetting the session', async () => {
    vi.useFakeTimers();
    try {
      sessionStorage.setItem('elmistr.refreshToken', 'refresh-1');
      let done = false;
      void auth.restore().then(() => (done = true));
      for (let attempt = 0; attempt < 5; attempt++) {
        expect(done).toBe(false);
        server.expectOne('/api/auth/refresh').error(new ProgressEvent('error'));
        await vi.advanceTimersByTimeAsync(8000);
      }
      expect(done).toBe(true);
      expect(sessionStorage.getItem('elmistr.refreshToken')).toBe('refresh-1');

      const refused = auth.restore();
      server.expectOne('/api/auth/refresh').flush(null, unauthorized);
      await vi.advanceTimersByTimeAsync(8000);
      await refused;
      expect(sessionStorage.length).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('takes over the new token when a copy of this tab renews the one they share', async () => {
    await signIn();
    const copy = new BroadcastChannel('elmistr.session');
    try {
      copy.postMessage({ old: 'refresh-of-another-tab', accessToken: 'access-8', refreshToken: 'refresh-8' });
      copy.postMessage({ old: 'refresh-1', accessToken: 'access-9', refreshToken: 'refresh-9' });
      await vi.waitFor(() => expect(sessionStorage.getItem('elmistr.refreshToken')).toBe('refresh-9'));
      expect(auth.accessToken).toBe('access-9');

      const heard = new Promise((resolve) => (copy.onmessage = ({ data }) => resolve(data)));
      const renewed = auth.refresh();
      const request = server.expectOne('/api/auth/refresh');
      expect(request.request.body).toEqual({ refreshToken: 'refresh-9' });
      request.flush(ok(reply(10)));
      await renewed;
      expect(await heard).toEqual({ old: 'refresh-9', accessToken: 'access-10', refreshToken: 'refresh-10' });
    } finally {
      copy.close();
    }
  });

  it('lets teachers and centers in, to their own pages', async () => {
    for (const [role, home] of [['TEACHER', '/my-students'], ['CENTER', '/my-center']] as const) {
      const done = auth.signIn('own@b.test', 'password');
      const { user, tokens } = reply(1, role === 'CENTER' ? ['MY_STUDENTS_READ', 'MY_CENTER_READ'] : ['MY_STUDENTS_READ']);
      server.expectOne('/api/auth/login').flush(ok({ user: { ...user, roles: [role] }, tokens }));
      expect(await done).toBe(true);
      expect(auth.homeUrl()).toBe(home);
    }
  });

  it('turns away accounts with no admin permissions', async () => {
    const done = auth.signIn('student@b.test', 'password');
    server.expectOne('/api/auth/login').flush(ok(reply(1, [])));
    expect(await done).toBe(false);
    expect(auth.user()).toBeNull();
    server.expectOne('/api/auth/logout').flush(ok(null));
  });
});
