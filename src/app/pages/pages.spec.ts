import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Auth } from '../core/auth';
import { changesInterceptor } from '../core/changes';
import { I18n } from '../core/i18n';
import { visiblePages } from '../core/pager';
import { Permission, User } from '../core/models';
import { CatalogPage } from './catalog';
import { CentersPage } from './centers';
import { UserPage } from './user';
import { UsersPage } from './users';

const math = { id: 1, code: 'MATH', nameEn: 'Mathematics', nameAr: 'رياضيات', sortOrder: 10, active: true };
const teacher = {
  id: 7, firstName: 'Mariam', lastName: 'Adel', fullName: 'Mariam Adel', email: null, phone: '+201001110001',
  status: 'PENDING_APPROVAL', roles: ['TEACHER'], permissions: [], reviewRequestedAt: '2026-01-01T00:00:00Z', rejectionReason: null,
};

const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('Management pages', () => {
  let server: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    sessionStorage.clear();
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([changesInterceptor])),
        provideHttpClientTesting(),
        provideRouter(
          [
            { path: 'subjects', component: CatalogPage, data: { kind: 'subjects' } },
            { path: 'users', component: UsersPage },
            { path: 'centers', component: CentersPage },
            { path: 'users/:id', component: UserPage },
          ],
          withComponentInputBinding(),
        ),
      ],
    });
    TestBed.inject(I18n).language.set('en');
    server = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  const text = () => harness.routeNativeElement!.textContent;
  const buttons = () => [...harness.routeNativeElement!.querySelectorAll('header button')].map((it) => it.textContent!.trim());

  async function reply(url: string, body: unknown): Promise<void> {
    server.expectOne((request) => request.url === url).flush(body as object);
    await settle();
    harness.detectChanges();
  }

  async function openTeacher(...permissions: Permission[]): Promise<void> {
    TestBed.inject(Auth).user.set({ id: 1, roles: ['ADMIN'], permissions } as unknown as User);
    await harness.navigateByUrl('/users/7');
    await reply('/api/users/7', teacher);
  }

  it('sends the filters in the address and lists the result', async () => {
    await harness.navigateByUrl('/subjects?q=ma&active=true&sort=code,desc');
    const { params } = server.expectOne((request) => request.url === '/api/subjects').request;
    expect(params.toString()).toBe('size=10&search=ma&active=true&sort=code,desc');
  });

  it('goes to the last sort step and back to the usual order', async () => {
    await harness.navigateByUrl('/subjects?sort=code,desc');
    await reply('/api/subjects', { items: [math], page: 0, size: 20, totalItems: 1, totalPages: 1 });
    expect(text()).toContain('Mathematics');
    const heading = harness.routeNativeElement!.querySelector('th[aria-sort]')!;
    expect(heading.getAttribute('aria-sort')).toBe('descending');
    heading.querySelector('button')!.click();
    await settle();
    harness.detectChanges();
    expect(server.expectOne((request) => request.url === '/api/subjects').request.params.has('sort')).toBe(false);
  });

  it('lets an admin who can approve see the documents and decide', async () => {
    await openTeacher('USER_READ', 'USER_STATUS_UPDATE', 'TEACHER_REVIEW');
    expect(buttons()).toEqual(['Reject', 'Approve']);
    server.expectOne('/api/users/7/files');
  });

  it('shows the pages around the current one', () => {
    expect(visiblePages(0, 1)).toEqual([0]);
    expect(visiblePages(0, 4)).toEqual([0, 1, 2, 3]);
    expect(visiblePages(5, 11)).toEqual([0, null, 4, 5, 6, null, 10]);
    expect(visiblePages(3, 11)).toEqual([0, 1, 2, 3, 4, null, 10]);
  });

  it('changes the page size of the users, remembers it and leaves a page that is gone', async () => {
    const list = { items: [teacher], page: 1, size: 10, totalItems: 25, totalPages: 3 };
    const asked = () => server.expectOne((request) => request.url === '/api/users');
    await harness.navigateByUrl('/users?page=1');
    await reply('/api/users', list);
    expect(text()).toContain('11–20 of 25');
    expect(text()).toContain('Page 2 of 3');
    const box = harness.routeNativeElement!.querySelector<HTMLInputElement>('app-pager input')!;
    const type = (value: string) => {
      box.value = value;
      box.dispatchEvent(new Event('change'));
      return box.value;
    };
    expect(type('')).toBe('10');
    expect(type('10')).toBe('10');
    expect(localStorage.getItem('elmistr.perPage')).toBeNull();
    expect(type('500')).toBe('100');
    await settle();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/users');
    const last = asked();
    expect(last.request.params.toString()).toBe('size=100');
    last.flush({ ...list, page: 0, size: 100, totalPages: 1 });
    expect(localStorage.getItem('elmistr.perPage')).toBe('100');

    await harness.navigateByUrl('/subjects');
    const other = server.expectOne((request) => request.url === '/api/subjects');
    expect(other.request.params.get('size')).toBe('100'); // One choice for all lists.

    await harness.navigateByUrl('/users?page=4');
    asked().flush({ ...list, items: [], page: 4, size: 10 });
    await settle();
    harness.detectChanges();
    await settle();
    expect(TestBed.inject(Router).url).toBe('/users?page=2');
  });

  it('goes back to the list as it was left, but opens a fresh one from the menu', async () => {
    const list = { items: [{ ...teacher }], page: 1, size: 20, totalItems: 21, totalPages: 2 };
    await harness.navigateByUrl('/users?role=TEACHER&page=1');
    await reply('/api/users', list);
    await openTeacher('USER_READ');
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('app-back-link a')!.click();
    await settle();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/users?role=TEACHER&page=1');
    // Shown before the server answers, and loaded again.
    expect(text()).toContain('Mariam Adel');
    await reply('/api/users', { ...list, items: [{ ...teacher, fullName: 'New Name' }] });
    expect(text()).toContain('New Name');

    await harness.navigateByUrl('/subjects');
    await harness.navigateByUrl('/users');
    expect(text()).not.toContain('New Name');
  });

  it('shows the centers of a teacher and lets only a center manager change them', async () => {
    const nile = { id: 3, name: 'Nile Center', address: 'Dokki', active: true };
    const offer = { places: [{ place: 'CENTER', centers: [nile], address: null, maxDistanceKm: null }], prices: [] };
    const profile = { about: null, yearsOfExperience: null, takingNewStudents: true, grades: [], subjects: [] };
    const show = async (...permissions: Permission[]) => {
      await openTeacher(...permissions);
      server.expectOne('/api/users/7/teacher-profile').flush(profile);
      await reply('/api/users/7/places-and-prices', offer);
    };
    await show('USER_READ');
    expect(text()).toContain('Nile Center');
    expect(text()).not.toContain('Remove');
    await harness.navigateByUrl('/subjects');
    await show('USER_READ', 'CENTER_TEACHER_UPDATE');
    expect(text()).toContain('Remove');
  });

  it('sends a location pasted from a map, and refuses anything else', async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
    TestBed.inject(Auth).user.set({ id: 1, roles: ['ADMIN'], permissions: ['CENTER_READ', 'CENTER_CREATE'] } as unknown as User);
    await harness.navigateByUrl('/centers');
    await reply('/api/centers', { items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 });
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLButtonElement>('header button')!.click();
    const save = async (location: string) => {
      const box = page.querySelector<HTMLInputElement>('#center-location')!;
      box.value = location;
      box.dispatchEvent(new Event('input'));
      page.querySelector('form')!.dispatchEvent(new Event('submit'));
      await settle();
      harness.detectChanges();
    };
    for (const wrong of ['Dokki', '30.04', '30.04, 31.23, 5']) {
      await save(wrong);
      expect(text()).toContain('Enter two numbers');
      server.expectNone((request) => request.method === 'POST');
    }
    await save(' 30.0444,31.2357 ');
    expect(server.expectOne((request) => request.method === 'POST').request.body).toEqual({ name: '', address: '', lat: 30.0444, lng: 31.2357 });
  });

  it('shows the audit log in words, and loads it again after a change', async () => {
    const change = { from: null, to: null, added: [], removed: [] };
    const entry = { id: 2, action: 'UPDATED', at: '2026-01-02T10:00:00Z', by: { id: 1, fullName: 'Root Admin' } };
    const log = {
      items: [
        {
          ...entry,
          changes: [
            { ...change, field: 'status', from: 'PENDING_APPROVAL', to: 'ACTIVE' },
            { ...change, field: 'teachingPlaces', added: ['OTHER'], removed: ['CENTER'] },
            { ...change, field: 'prices', added: ['PREP_1 CENTER 100 90 80 70'] },
            { ...change, field: 'password' },
          ],
        },
        { ...entry, id: 1, action: 'CREATED', by: null, changes: [] },
      ],
      page: 0, size: 10, totalItems: 2, totalPages: 1,
    };
    await openTeacher('USER_READ', 'USER_STATUS_UPDATE', 'AUDIT_READ');
    await reply('/api/audit/USER/7/log', log);
    const card = () => harness.routeNativeElement!.querySelector('app-audit-log-card')!.textContent!.replace(/\s+/g, ' ');
    for (const words of ['Root Admin', 'Status: Waiting for approval changed to Active', 'Added Other place', 'Removed Center', 'Center: 100 / 90 / 80 / 70', 'Password changed', 'Not signed in Created']) {
      expect(card()).toContain(words);
    }
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
    [...harness.routeNativeElement!.querySelectorAll<HTMLButtonElement>('header button')].find((it) => it.textContent!.trim() === 'Approve')!.click();
    await reply('/api/users/7/status', { ...teacher, status: 'ACTIVE' });
    await reply('/api/audit/USER/7/log', { ...log, items: [], totalItems: 0 });
    expect(card()).toContain('No changes yet.');
  });

  it('does not ask for the audit log without permission', async () => {
    await openTeacher('USER_READ');
    server.expectNone((request) => request.url.startsWith('/api/audit/'));
    expect(text()).not.toContain('Audit log');
  });

  it('does not ask for documents an admin may not see', async () => {
    await openTeacher('USER_READ');
    expect(buttons()).toEqual([]);
    server.expectNone('/api/users/7/files');
  });

  it('shows only the actions an admin has a permission for', async () => {
    const list = { items: [math], page: 0, size: 10, totalItems: 1, totalPages: 1 };
    const actions = async (...permissions: Permission[]) => {
      TestBed.inject(Auth).user.set({ id: 1, roles: ['ADMIN'], permissions } as unknown as User);
      await harness.navigateByUrl('/centers');
      server.match(() => true);
      await harness.navigateByUrl('/subjects');
      await reply('/api/subjects', list);
      const page = harness.routeNativeElement!;
      return [
        ...[...page.querySelectorAll('header button, tbody button')].map((it) => it.textContent!.trim()),
        page.querySelector<HTMLInputElement>('tbody input')!.disabled ? 'fixed' : 'switch',
      ];
    };
    expect(await actions('SUBJECT_READ', 'GRADE_UPDATE')).toEqual(['fixed']);
    expect(await actions('SUBJECT_READ', 'SUBJECT_DELETE')).toEqual(['Delete', 'fixed']);
    expect(await actions('SUBJECT_READ', 'SUBJECT_CREATE', 'SUBJECT_UPDATE')).toEqual(['Add subject', 'Edit', 'switch']);
  });
});
