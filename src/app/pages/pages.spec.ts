import { vi } from 'vitest';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Auth } from '../core/auth';
import { changesInterceptor } from '../core/changes';
import { I18n } from '../core/i18n';
import { visiblePages } from '../core/pager';
import { BaseResponse, Permission, User } from '../core/models';
import { CatalogPage } from './catalog';
import { CentersPage } from './centers';
import { ChildPage } from './child';
import { DeletedPage } from './deleted';
import { ForgotPasswordPage } from './forgot-password';
import { MyStudentPage } from './my-student';
import { MyTeacherPage } from './my-teacher';
import { OtpSettingsPage } from './otp-settings';
import { RolesPage } from './roles';
import { Shell } from './shell';
import { UserPage } from './user';
import { UsersPage } from './users';

const math = { id: '01a2c40f-0000-7000-8000-000000000001', code: 'MATH', nameEn: 'Mathematics', nameAr: 'رياضيات', sortOrder: 10, active: true };
const teacher = {
  id: '01a2c40f-0000-7000-8000-000000000007', firstName: 'Mariam', lastName: 'Adel', fullName: 'Mariam Adel', email: null, phone: '+201001110001',
  status: 'PENDING_APPROVAL', roles: ['TEACHER'], permissions: [], reviewRequestedAt: '2026-01-01T00:00:00Z', rejectionReason: null,
};

const ok = <T>(data: T): BaseResponse<T> => ({ success: true, code: null, message: null, data, errors: {} });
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
            { path: 'my-teachers/:id', component: MyTeacherPage },
            { path: 'my-students/:kind/:id', component: MyStudentPage },
            { path: 'children/:id', component: ChildPage },
            { path: 'deleted', component: DeletedPage },
            { path: 'settings/otp', component: OtpSettingsPage },
            { path: 'forgot', component: ForgotPasswordPage },
            { path: 'shell', component: Shell, children: [] },
            { path: 'roles', component: RolesPage, canDeactivate: [(page: RolesPage) => page.mayLeave()] },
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
    server.expectOne((request) => request.url === url).flush(ok(body));
    await settle();
    harness.detectChanges();
  }

  async function openTeacher(...permissions: Permission[]): Promise<void> {
    TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['ADMIN'], permissions } as unknown as User);
    await harness.navigateByUrl('/users/01a2c40f-0000-7000-8000-000000000007');
    await reply('/api/users/01a2c40f-0000-7000-8000-000000000007', teacher);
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
    server.expectOne('/api/users/01a2c40f-0000-7000-8000-000000000007/files');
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
    last.flush(ok({ ...list, page: 0, size: 100, totalPages: 1 }));
    expect(localStorage.getItem('elmistr.perPage')).toBe('100');

    await harness.navigateByUrl('/subjects');
    const other = server.expectOne((request) => request.url === '/api/subjects');
    expect(other.request.params.get('size')).toBe('100'); // One choice for all lists.

    await harness.navigateByUrl('/users?page=4');
    asked().flush(ok({ ...list, items: [], page: 4, size: 10 }));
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
    const nile = { id: '01a2c40f-0000-7000-8000-000000000003', name: 'Nile Center', address: 'Dokki', active: true };
    const offer = { places: [{ place: 'CENTER', centers: [nile], address: null, maxDistanceKm: null }], prices: [] };
    const profile = { about: null, yearsOfExperience: null, takingNewStudents: true, grades: [], subjects: [] };
    const show = async (...permissions: Permission[]) => {
      await openTeacher(...permissions);
      server.expectOne('/api/users/01a2c40f-0000-7000-8000-000000000007/teacher-profile').flush(ok(profile));
      await reply('/api/users/01a2c40f-0000-7000-8000-000000000007/places-and-prices', offer);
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
    TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['ADMIN'], permissions: ['CENTER_READ', 'CENTER_CREATE'] } as unknown as User);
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
    const entry = { id: 2, action: 'UPDATED', at: '2026-01-02T10:00:00Z', by: { id: '01a2c40f-0000-7000-8000-000000000001', fullName: 'Root Admin' } };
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
    await reply('/api/audit/USER/01a2c40f-0000-7000-8000-000000000007/log', log);
    const card = () => harness.routeNativeElement!.querySelector('app-audit-log-card')!.textContent!.replace(/\s+/g, ' ');
    for (const words of ['Root Admin', 'Status: Waiting for approval changed to Active', 'Added Other place', 'Removed Center', 'Center: 100 / 90 / 80 / 70', 'Password changed', 'Not signed in Created']) {
      expect(card()).toContain(words);
    }
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
    [...harness.routeNativeElement!.querySelectorAll<HTMLButtonElement>('header button')].find((it) => it.textContent!.trim() === 'Approve')!.click();
    await reply('/api/users/01a2c40f-0000-7000-8000-000000000007/status', { ...teacher, status: 'ACTIVE' });
    await reply('/api/audit/USER/01a2c40f-0000-7000-8000-000000000007/log', { ...log, items: [], totalItems: 0 });
    expect(card()).toContain('No changes yet.');
  });

  it('shows the sessions of a teacher, the groups in one and who is in them', async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
    const saved = { id: '01a2c40f-0000-7000-8000-000000000004', startDate: '2020-09-01', endDate: '2021-06-30', status: 'SAVED', groupCount: 0, studentCount: 0 };
    const open = { ...saved, id: '01a2c40f-0000-7000-8000-000000000005', startDate: '2021-09-01', endDate: '2999-06-30', status: 'OPEN', groupCount: 1, studentCount: 1 };
    const later = { ...open, id: '01a2c40f-0000-7000-8000-000000000006', startDate: '2999-09-01', endDate: '3000-06-30' };
    const group = {
      id: '01a2c40f-0000-7000-8000-000000000008', name: 'Prep 3 B', grade: 'PREP_3', place: 'CENTER', center: { id: '01a2c40f-0000-7000-8000-000000000003', name: 'Nile Center' }, seats: 12, studentCount: 1,
      price: { grade: 'PREP_3', place: 'CENTER', oneSession: 180, severalSessions: 170, term: 150, fullYear: 135 },
      slots: [
        { day: 'SATURDAY', date: null, startTime: '17:00', minutes: 90 },
        { day: 'MONDAY', date: '2026-01-05', startTime: '09:30', minutes: 60 },
      ],
    };
    const show = async (...permissions: Permission[]) => {
      await openTeacher(...permissions);
      await reply('/api/users/01a2c40f-0000-7000-8000-000000000007/sessions', [later, open, saved]);
      await reply('/api/users/01a2c40f-0000-7000-8000-000000000007/sessions/01a2c40f-0000-7000-8000-000000000005', { session: open, groups: [group] });
    };
    const card = () => harness.routeNativeElement!.querySelector('app-sessions-card')!;
    const words = () => card().textContent!.replace(/\s+/g, ' ');
    await show('USER_READ');
    expect(words()).toContain('Prep 3 B');
    expect(words()).toContain('1 of 12');
    expect(words()).toContain('Nile Center');
    expect(words()).toMatch(/Saturday 5:00 pm, 90 minutes, every week/i);
    expect(words()).toMatch(/Monday 9:30 am, 60 minutes, 5 Jan 2026/i);
    // Without permission to see who learns with whom, the details leave out the students.
    card().querySelector<HTMLButtonElement>('tbody button')!.click();
    await settle();
    harness.detectChanges();
    const dialog = () => card().querySelector('dialog')!.textContent!.replace(/\s+/g, ' ');
    expect(dialog()).toMatch(/Seats taken\s*1 of 12.*180 EGP.*Saturday 5:00 pm, 90 minutes, every week.*Monday 9:30 am/i);
    expect(dialog()).not.toContain('Students');
    server.expectNone('/api/users/01a2c40f-0000-7000-8000-000000000007/groups/01a2c40f-0000-7000-8000-000000000008');

    await harness.navigateByUrl('/subjects');
    await show('USER_READ', 'MEMBERSHIP_READ');
    card().querySelector<HTMLButtonElement>('tbody button')!.click();
    await settle();
    harness.detectChanges();
    const student = { kind: 'CHILD', id: '01a2c40f-0000-7000-8000-000000000009', fullName: 'Yara Hisham', paysFor: 'TERM', paidInCash: true, pricePerSession: 150 };
    await reply('/api/users/01a2c40f-0000-7000-8000-000000000007/groups/01a2c40f-0000-7000-8000-000000000008', { group, students: [student] });
    expect(words()).toContain('Yara Hisham Pays for a term · 150 EGP per session');
    expect(words()).toContain('Paid in cash');

    const box = card().querySelector('select')!;
    box.selectedIndex = 2;
    box.dispatchEvent(new Event('change'));
    await settle();
    harness.detectChanges();
    await reply('/api/users/01a2c40f-0000-7000-8000-000000000007/sessions/01a2c40f-0000-7000-8000-000000000004', { session: saved, groups: [] });
    expect(words()).toContain('No groups in this session yet.');
  });

  it('shows a center the groups its teacher has there', async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['CENTER'], permissions: ['MY_CENTER_READ', 'MY_STUDENTS_READ'] } as unknown as User);
    await harness.navigateByUrl('/my-teachers/01a2c40f-0000-7000-8000-000000000007');
    const profile = { about: null, yearsOfExperience: null, takingNewStudents: true, grades: [], subjects: [] };
    await reply('/api/me/center/teachers/01a2c40f-0000-7000-8000-000000000007', { id: '01a2c40f-0000-7000-8000-000000000007', fullName: 'Mariam Adel', profile, prices: [] });
    const session = { id: '01a2c40f-0000-7000-8000-000000000005', startDate: '2021-09-01', endDate: '2999-06-30', status: 'OPEN', groupCount: 1, studentCount: 2 };
    const group = { id: '01a2c40f-0000-7000-8000-000000000008', name: 'Prep 3 B', grade: 'PREP_3', place: 'CENTER', center: null, seats: 12, studentCount: 2, price: null, slots: ['12:00', '14:00', '16:00', '18:00'].map((startTime) => ({ day: 'FRIDAY', date: null, startTime, minutes: 120 })) };
    await reply('/api/me/center/teachers/01a2c40f-0000-7000-8000-000000000007/sessions', [session]);
    await reply('/api/me/center/teachers/01a2c40f-0000-7000-8000-000000000007/sessions/01a2c40f-0000-7000-8000-000000000005', { session, groups: [group] });
    const card = harness.routeNativeElement!.querySelector('app-sessions-card')!;
    // The table shows only the first few, and the details show all.
    expect(card.querySelector('tbody')!.textContent).toContain('+1 more');
    expect(card.querySelector('tbody')!.textContent).not.toMatch(/6:00 pm/i);
    card.querySelector<HTMLButtonElement>('tbody button')!.click();
    await settle();
    harness.detectChanges();
    await reply('/api/me/center/teachers/01a2c40f-0000-7000-8000-000000000007/groups/01a2c40f-0000-7000-8000-000000000008', { group, students: [{ kind: 'CHILD', id: '01a2c40f-0000-7000-8000-000000000009', fullName: 'Yara Hisham', paysFor: 'TERM', paidInCash: false, pricePerSession: null }] });
    expect(card.textContent).toContain('Yara Hisham');
    expect(card.querySelector('dialog')!.textContent).toMatch(/Friday 6:00 pm, 120 minutes/i);
    expect(card.querySelector('li a')!.getAttribute('href')).toBe('/my-students/CHILD/01a2c40f-0000-7000-8000-000000000009');
  });

  it('shows the groups and sessions of a student to an admin and a center', async () => {
    const joined = {
      teacher: { id: '01a2c40f-0000-7000-8000-000000000007', fullName: 'Mariam Adel', subjects: [] },
      session: { id: '01a2c40f-0000-7000-8000-000000000005', startDate: '2021-09-01', endDate: '2999-06-30', status: 'OPEN' },
      group: { id: '01a2c40f-0000-7000-8000-000000000008', name: 'Prep 3 B', grade: 'PREP_3', place: 'CENTER', center: { id: '01a2c40f-0000-7000-8000-000000000003', name: 'Nile Center' }, seats: 12, studentCount: 2, price: null, slots: [{ day: 'FRIDAY', date: null, startTime: '18:00', minutes: 120 }] },
      paysFor: 'TERM', paidInCash: true, pricePerSession: 150,
    };
    const card = () => harness.routeNativeElement!.querySelector('app-study-groups-card')!;
    const check = (teacherLink: string) => {
      for (const words of ['Prep 3 B', 'Mariam Adel', '1 Sept 2021', 'Open', 'Nile Center', 'Pays for a term', '150 EGP per session', 'Paid in cash']) expect(card().textContent).toContain(words);
      expect(card().textContent).toMatch(/Friday 6:00 pm, 120 minutes, every week/i);
      expect(card().querySelector('a')!.getAttribute('href')).toBe(teacherLink);
    };
    TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['ADMIN'], permissions: ['CHILD_READ', 'MEMBERSHIP_READ'] } as unknown as User);
    await harness.navigateByUrl('/children/01a2c40f-0000-7000-8000-000000000009');
    const child = { id: '01a2c40f-0000-7000-8000-000000000009', firstName: 'Yara', lastName: 'Hisham', grade: 'PREP_3', schoolType: null, school: null, createdAt: null, updatedAt: null };
    await reply('/api/children/01a2c40f-0000-7000-8000-000000000009', { ...child, user: { id: '01a2c40f-0000-7000-8000-000000000002', fullName: '', email: null, phone: null, relation: null, status: 'ACTIVE' } });
    const older = {
      ...joined, teacher: { id: '01a2c40f-0000-7000-8000-000000000006', fullName: 'Tarek Fouad', subjects: [] }, group: { ...joined.group, id: '01a2c40f-0000-7000-8000-000000000004', name: 'Prep 2 A' },
      session: { id: '01a2c40f-0000-7000-8000-000000000003', startDate: '2020-09-01', endDate: '2021-06-30', status: 'SAVED' },
    };
    await reply('/api/children/01a2c40f-0000-7000-8000-000000000009/study-groups', [joined, older]);
    check('/users/01a2c40f-0000-7000-8000-000000000007');
    const box = card().querySelector('select')!;
    expect([...box.options].map((it) => it.textContent!.trim())).toEqual([
      'All sessions', '1 Sept 2021 – 30 Jun 2999 · Mariam Adel', '1 Sept 2020 – 30 Jun 2021 · Tarek Fouad',
    ]);
    const names = async (index: number) => {
      box.selectedIndex = index;
      box.dispatchEvent(new Event('change'));
      await settle();
      harness.detectChanges();
      return [...card().querySelectorAll('tbody button')].map((it) => it.textContent);
    };
    expect(await names(2)).toEqual(['Prep 2 A']);
    expect(await names(1)).toEqual(['Prep 3 B']);
    expect(await names(0)).toEqual(['Prep 3 B', 'Prep 2 A']);
    // A group opens with its slots and everyone in it.
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    const openGroup = async (url: string) => {
      card().querySelector<HTMLButtonElement>('tbody button')!.click();
      await settle();
      harness.detectChanges();
      const other = { kind: 'CHILD', id: '01a2c40f-0000-7000-8000-000000000010', fullName: 'Omar Sayed', paysFor: 'ONE_SESSION', paidInCash: false, pricePerSession: 180 };
      await reply(url, { group: joined.group, students: [other] });
      const dialog = card().querySelector('dialog')!;
      expect(dialog.textContent).toMatch(/Prep 3 B.*2 of 12.*Friday 6:00 pm, 120 minutes, every week.*Omar Sayed/is);
      return dialog.querySelector('li a')!.getAttribute('href');
    };
    expect(await openGroup('/api/users/01a2c40f-0000-7000-8000-000000000007/groups/01a2c40f-0000-7000-8000-000000000008')).toBe('/children/01a2c40f-0000-7000-8000-000000000010');

    TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['CENTER'], permissions: ['MY_CENTER_READ', 'MY_STUDENTS_READ', 'MY_STUDENTS_UPDATE'] } as unknown as User);
    await harness.navigateByUrl('/my-students/CHILD/01a2c40f-0000-7000-8000-000000000009');
    const student = { kind: 'CHILD', id: '01a2c40f-0000-7000-8000-000000000009', fullName: 'Yara Hisham', grade: 'PREP_3', managedBy: '', schoolType: null, school: null, relation: null, teachers: [], ownStudent: false };
    await reply('/api/me/center/students/CHILD/01a2c40f-0000-7000-8000-000000000009', student);
    await reply('/api/me/center/students/CHILD/01a2c40f-0000-7000-8000-000000000009/study-groups', [joined]);
    check('/my-teachers/01a2c40f-0000-7000-8000-000000000007');
    expect(card().querySelectorAll('select option').length).toBe(2); // Also with one session, so the filter is always in its place.
    expect(await openGroup('/api/me/center/teachers/01a2c40f-0000-7000-8000-000000000007/groups/01a2c40f-0000-7000-8000-000000000008')).toBe('/my-students/CHILD/01a2c40f-0000-7000-8000-000000000010');
    // Not on the center's own list, so there is nothing to remove.
    expect(buttons()).toEqual([]);
  });

  it('explains an invited parent, who has no name yet', async () => {
    TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['ADMIN'], permissions: ['USER_READ', 'CHILD_READ'] } as unknown as User);
    await harness.navigateByUrl('/users/01a2c40f-0000-7000-8000-000000000007');
    await reply('/api/users/01a2c40f-0000-7000-8000-000000000007', { ...teacher, fullName: '', status: 'ACTIVE', roles: ['USER'], reviewRequestedAt: null, invited: true });
    await reply('/api/users/01a2c40f-0000-7000-8000-000000000007/children', [{ id: '01a2c40f-0000-7000-8000-000000000009', firstName: 'Yara', lastName: 'Hisham', grade: 'PREP_3', schoolType: null, school: null }]);
    expect(text()).toContain('Not signed up yet');
    expect(text()).toContain('Yara Hisham');
    expect(harness.routeNativeElement!.querySelector('.status')!.textContent).toBe('Invited');
    expect(harness.routeNativeElement!.querySelector('.avatar i')).not.toBeNull();
    expect(text()).not.toContain('schoolType');
  });

  it('asks before a student leaves a teacher, and then loads the groups again', async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
    TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['ADMIN'], permissions: ['CHILD_READ', 'MEMBERSHIP_READ', 'MEMBERSHIP_UPDATE'] } as unknown as User);
    await harness.navigateByUrl('/children/01a2c40f-0000-7000-8000-000000000003');
    await reply('/api/children/01a2c40f-0000-7000-8000-000000000003', {
      id: '01a2c40f-0000-7000-8000-000000000003', firstName: 'Omar', lastName: 'Sayed', grade: 'PREP_3', schoolType: null, school: null, createdAt: null, updatedAt: null,
      user: { id: '01a2c40f-0000-7000-8000-000000000009', fullName: '', email: null, phone: '+201001110009', relation: null, status: 'ACTIVE', invited: true },
    });
    await reply('/api/children/01a2c40f-0000-7000-8000-000000000003/study-groups', []);
    await reply('/api/children/01a2c40f-0000-7000-8000-000000000003/memberships', { teachers: [{ id: '01a2c40f-0000-7000-8000-000000000007', fullName: 'Mariam Adel', subjects: [] }], centers: [] });
    expect(harness.routeNativeElement!.querySelector('.status')!.textContent).toBe('Invited');

    const press = async (scope: string) => {
      [...harness.routeNativeElement!.querySelectorAll<HTMLButtonElement>(`app-memberships-card ${scope} button`)].find((it) => it.textContent!.trim() === 'Remove')!.click();
      await settle();
      harness.detectChanges();
    };
    await press('table');
    expect(text()).toContain("The student also leaves this teacher's groups");
    server.expectNone((request) => request.method === 'DELETE');
    await press('dialog');
    server.expectOne({ method: 'DELETE', url: '/api/children/01a2c40f-0000-7000-8000-000000000003/teachers/01a2c40f-0000-7000-8000-000000000007' }).flush(ok(null));
    await settle();
    harness.detectChanges();
    server.expectOne('/api/children/01a2c40f-0000-7000-8000-000000000003/memberships');
    server.expectOne('/api/children/01a2c40f-0000-7000-8000-000000000003/study-groups');
  });

  it('asks before leaving permissions that are not saved, except when signing out', async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
    const auth = TestBed.inject(Auth);
    const router = TestBed.inject(Router);
    auth.user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['SUPER_ADMIN'], permissions: ['ROLE_READ', 'ROLE_UPDATE'] } as unknown as User);
    await harness.navigateByUrl('/roles');
    await reply('/api/roles', [{ id: '01a2c40f-0000-7000-8000-000000000002', name: 'ADMIN', permissions: ['USER_READ'] }]);
    const press = (label: string) => [...harness.routeNativeElement!.querySelectorAll('dialog button')].find((it) => it.textContent!.trim() === label)! as HTMLButtonElement;
    harness.routeNativeElement!.querySelector<HTMLInputElement>('.matrix input')!.click();
    harness.detectChanges();

    const stays = router.navigateByUrl('/users');
    await settle();
    press('Keep editing').click();
    harness.routeNativeElement!.querySelector('dialog')!.dispatchEvent(new Event('close'));
    expect(await stays).toBe(false);
    expect(router.url).toBe('/roles');

    const leaves = router.navigateByUrl('/users');
    await settle();
    press('Leave').click();
    expect(await leaves).toBe(true);

    await harness.navigateByUrl('/roles');
    await reply('/api/roles', [{ id: '01a2c40f-0000-7000-8000-000000000002', name: 'ADMIN', permissions: ['USER_READ'] }]);
    harness.routeNativeElement!.querySelector<HTMLInputElement>('.matrix input')!.click();
    auth.user.set(null);
    expect(await router.navigateByUrl('/users')).toBe(true);
  });

  const otpProvider = (id: string, type: string) => ({
    id: `01a2c40f-0000-7000-8000-00000000002${id}`, type, channels: ['SMS'], readyChannels: ['SMS'], active: true,
    fields: [{ name: 'accountSid', secret: false, required: true }, { name: 'authToken', secret: true, required: true }],
    settings: { accountSid: 'AC1' }, lastSentAt: null, lastFailedAt: null, lastError: null,
  });
  const codeSettings = {
    fixedCode: false,
    channels: [
      { channel: 'WHATSAPP', active: true, usesServerSettings: false, providers: [] },
      { channel: 'SMS', active: true, usesServerSettings: false, providers: ['TWILIO', 'SMS_MISR'] },
    ],
    providers: [otpProvider('0', 'TWILIO'), otpProvider('1', 'SMS_MISR')],
  };

  async function openOtp(...permissions: Permission[]): Promise<void> {
    TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['ADMIN'], permissions } as unknown as User);
    // jsdom has no dialogs.
    HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
    HTMLDialogElement.prototype.close ??= function () { this.open = false; };
    await harness.navigateByUrl('/settings/otp');
    await reply('/api/code-providers', codeSettings);
  }

  it('keeps the settings in a menu that opens, for those who may see one', async () => {
    const asAdmin = (...permissions: Permission[]) => TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['ADMIN'], permissions } as unknown as User);
    asAdmin('CODE_PROVIDER_READ');
    await harness.navigateByUrl('/shell');
    const page = harness.routeNativeElement!;
    const menu = page.querySelector<HTMLElement>('#settings-menu')!;
    const button = page.querySelector<HTMLButtonElement>('[aria-controls="settings-menu"]')!;
    expect(menu.hidden).toBe(true);
    button.click();
    harness.detectChanges();
    expect(menu.hidden).toBe(false);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(menu.querySelector('a')!.getAttribute('href')).toBe('/settings/otp');
    asAdmin('USER_READ');
    harness.detectChanges();
    expect(page.querySelector('#settings-menu')).toBeNull();
  });

  it('shows an admin how codes are sent without letting them change it', async () => {
    await openOtp('CODE_PROVIDER_READ');
    expect(text()).toContain('Twilio');
    const page = harness.routeNativeElement!;
    expect(page.querySelectorAll('section button').length).toBe(0);
    expect(page.querySelector<HTMLInputElement>('section input')!.disabled).toBe(true);
  });

  it('edits a provider without knowing its secret, and changes the order of the channels', async () => {
    await openOtp('CODE_PROVIDER_READ', 'CODE_PROVIDER_UPDATE');
    const button = (name: string) => harness.routeNativeElement!.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!;
    button('Edit: Twilio').click();
    harness.detectChanges();
    await settle();
    const form = harness.routeNativeElement!.querySelector('form')!;
    expect(form.querySelector<HTMLInputElement>('#provider-authToken')!.value).toBe('');
    form.dispatchEvent(new Event('submit'));
    const saved = server.expectOne('/api/code-providers/01a2c40f-0000-7000-8000-000000000020');
    expect(saved.request.body).toEqual({ settings: { accountSid: 'AC1', authToken: '' } });
    saved.flush(ok(null));
    await settle();
    await reply('/api/code-providers', codeSettings);

    harness.routeNativeElement!.querySelector<HTMLInputElement>('#use-SMS')!.click();
    const status = server.expectOne('/api/code-providers/channels/SMS/status');
    expect(status.request.body).toEqual({ active: false });
    status.flush(ok(null));
    await settle();
    await reply('/api/code-providers', codeSettings);

    button('Move up: SMS').click();
    expect(server.expectOne('/api/code-providers/channels').request.body).toEqual({ channels: ['SMS', 'WHATSAPP'] });
    server.match(() => true);
  });

  it('changes the order of the providers', async () => {
    await openOtp('CODE_PROVIDER_READ', 'CODE_PROVIDER_UPDATE');
    expect(text()).toContain('Twilio, then SMS Misr');
    expect(text()).not.toContain('Add provider');
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('button[aria-label="Move up: SMS Misr"]')!.click();
    expect(server.expectOne('/api/code-providers/order').request.body).toEqual({
      providers: ['01a2c40f-0000-7000-8000-000000000021', '01a2c40f-0000-7000-8000-000000000020'],
    });
  });

  it('sends a reset code again by the chosen channel, after a minute', async () => {
    await harness.navigateByUrl('/forgot');
    const page = harness.routeNativeElement!;
    const input = page.querySelector<HTMLInputElement>('#identifier')!;
    input.value = 'me@example.com';
    input.dispatchEvent(new Event('input'));
    vi.useFakeTimers();
    try {
      const wait = async () => { await vi.advanceTimersByTimeAsync(1); harness.detectChanges(); };
      page.querySelector('form')!.dispatchEvent(new Event('submit'));
      const first = server.expectOne('/api/auth/forgot-password');
      expect(first.request.body).toEqual({ identifier: 'me@example.com', channel: undefined });
      first.flush(ok(null));
      await wait();
      server.expectOne('/api/auth/codes/channels?purpose=RESET_PASSWORD').flush(ok(['SMS', 'EMAIL']));
      await wait();
      const byEmail = [...page.querySelectorAll('button')].find((it) => it.textContent!.trim() === 'Email')!;
      expect(byEmail.disabled).toBe(true);
      await vi.advanceTimersByTimeAsync(60_000);
      harness.detectChanges();
      expect(byEmail.disabled).toBe(false);
      byEmail.click();
      expect(server.expectOne('/api/auth/forgot-password').request.body).toEqual({ identifier: 'me@example.com', channel: 'EMAIL' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('lists deleted records by kind and restores one', async () => {
    const group = { id: '01a2c40f-0000-7000-8000-000000000009', name: 'Prep 3 A', owner: { id: '01a2c40f-0000-7000-8000-000000000007', fullName: 'Mariam Adel' }, startDate: '2026-09-01', endDate: '2027-06-30', deletedAt: '2026-12-29T10:00:00Z', deletedBy: { id: '01a2c40f-0000-7000-8000-000000000007', fullName: 'Mariam Adel' } };
    const list = (items: unknown[]) => ({ items, page: 0, size: 10, totalItems: items.length, totalPages: items.length });
    await harness.navigateByUrl('/deleted?kind=nonsense');
    await reply('/api/deleted/CHILD', list([]));
    expect(text()).toContain('Nothing was deleted here');

    await harness.navigateByUrl('/deleted?kind=GROUP');
    await reply('/api/deleted/GROUP', list([group]));
    expect(text()).toContain('Prep 3 A');
    expect(text()).toContain('1 Sept 2026 – 30 Jun 2027');
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('tbody button')!.click();
    const request = server.expectOne('/api/deleted/GROUP/01a2c40f-0000-7000-8000-000000000009/restore');
    expect(request.request.method).toBe('POST');
    request.flush(ok(null));
    await settle();
    harness.detectChanges();
    await reply('/api/deleted/GROUP', list([]));
    expect(text()).not.toContain('Prep 3 A');
  });

  it('does not ask for the audit log without permission', async () => {
    await openTeacher('USER_READ');
    server.expectNone((request) => request.url.startsWith('/api/audit/'));
    expect(text()).not.toContain('Audit log');
  });

  it('does not ask for documents an admin may not see', async () => {
    await openTeacher('USER_READ');
    expect(buttons()).toEqual([]);
    server.expectNone('/api/users/01a2c40f-0000-7000-8000-000000000007/files');
  });

  it('shows only the actions an admin has a permission for', async () => {
    const list = { items: [math], page: 0, size: 10, totalItems: 1, totalPages: 1 };
    const actions = async (...permissions: Permission[]) => {
      TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['ADMIN'], permissions } as unknown as User);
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
