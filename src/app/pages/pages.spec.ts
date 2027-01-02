import { vi } from 'vitest';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Auth } from '../core/auth';
import { changesInterceptor } from '../core/changes';
import { GoogleMaps, Maps } from '../core/google-maps';
import { I18n } from '../core/i18n';
import { visiblePages } from '../core/pager';
import { BaseResponse, Permission, User } from '../core/models';
import { AppConfigSettingsPage } from './app-config-settings';
import { BookingsPage } from './bookings';
import { CatalogPage } from './catalog';
import { CentersPage } from './centers';
import { CenterPage } from './center';
import { ChildPage } from './child';
import { DeletedPage } from './deleted';
import { ForgotPasswordPage } from './forgot-password';
import { GroupsPage } from './groups';
import { MySeasonsPage } from './my-seasons';
import { MyStudentPage } from './my-student';
import { MyTeacherPage } from './my-teacher';
import { OtpSettingsPage } from './otp-settings';
import { ParentsPage } from './parents';
import { PaymentSettingsPage } from './payment-settings';
import { OnlinePaymentsPage } from './online-payments';
import { PaymentsPage } from './payments';
import { PayoutAccountsPage } from './payout-accounts';
import { PlanSettingsPage } from './plan-settings';
import { RolesPage } from './roles';
import { SessionsPage } from './sessions';
import { Shell } from './shell';
import { StorePurchasesPage } from './store-purchases';
import { SubscriptionsPage } from './subscriptions';
import { TeachersMapPage } from './teachers-map';
import { UserPage } from './user';
import { UsersPage } from './users';

const math = { id: '01a2c40f-0000-7000-8000-000000000001', code: 'MATH', nameEn: 'Mathematics', nameAr: 'رياضيات', sortOrder: 10, active: true };
const teacher = {
  id: '01a2c40f-0000-7000-8000-000000000007', firstName: 'Mariam', lastName: 'Adel', fullName: 'Mariam Adel', email: null, phone: '+201001110001',
  status: 'PENDING_APPROVAL', roles: ['TEACHER'], permissions: [], reviewRequestedAt: '2026-01-01T00:00:00Z', rejectionReason: null,
};

const ok = <T>(data: T): BaseResponse<T> => ({ success: true, code: null, message: null, data, errors: {} });
const none = { sessionCount: 0, attendancePercent: null };
/** As the backend sends a season with its groups, and a group with its students. */
const seasonWith = <T extends { id: string }>(season: unknown, groups: T[], progress: object = none) => ({ season, groups, progress, groupProgress: groups.map(({ id }) => ({ groupId: id, progress })) });
const groupWith = <T extends { kind: string; id: string }>(group: unknown, students: T[], done: object = { attendedCount: 0, sessionCount: 0, quizAverage: null }) =>
  ({ group, students, progress: none, studentProgress: students.map(({ kind, id }) => ({ kind, id, ...done })) });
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
            { path: 'centers/:id', component: CenterPage },
            { path: 'users/:id', component: UserPage },
            { path: 'groups', component: GroupsPage },
            { path: 'teachers-map', component: TeachersMapPage },
            { path: 'teaching/groups', component: GroupsPage, data: { mine: true } },
            { path: 'teaching/sessions', component: SessionsPage, data: { mine: true } },
            { path: 'teaching/bookings', component: BookingsPage, data: { mine: true } },
            { path: 'my-groups', component: GroupsPage, data: { atMyCenter: true } },
            { path: 'sessions', component: SessionsPage },
            { path: 'my-sessions', component: SessionsPage, data: { atMyCenter: true } },
            { path: 'my-seasons', component: MySeasonsPage },
            { path: 'my-teachers/:id', component: MyTeacherPage },
            { path: 'my-students/:kind/:id', component: MyStudentPage },
            { path: 'children/:id', component: ChildPage },
            { path: 'parents', component: ParentsPage },
            { path: 'my-parents', component: ParentsPage, data: { own: true } },
            { path: 'deleted', component: DeletedPage },
            { path: 'bookings', component: BookingsPage },
            { path: 'payments', component: PaymentsPage },
            { path: 'online-payments', component: OnlinePaymentsPage },
            { path: 'payout-accounts', component: PayoutAccountsPage },
            { path: 'subscriptions', component: SubscriptionsPage },
            { path: 'store-purchases', component: StorePurchasesPage },
            { path: 'settings/apps', component: AppConfigSettingsPage },
            { path: 'settings/otp', component: OtpSettingsPage },
            { path: 'settings/payments', component: PaymentSettingsPage },
            { path: 'settings/plans', component: PlanSettingsPage },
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

  it('shows the seasons of a teacher, the groups in one and who is in them', async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
    const saved = { id: '01a2c40f-0000-7000-8000-000000000004', center: null, startDate: '2020-09-01', endDate: '2021-06-30', status: 'SAVED', groupCount: 0, studentCount: 0 };
    const open = { ...saved, id: '01a2c40f-0000-7000-8000-000000000005', startDate: '2021-09-01', endDate: '2999-06-30', status: 'OPEN', groupCount: 1, studentCount: 1 };
    const later = { ...open, id: '01a2c40f-0000-7000-8000-000000000006', startDate: '2999-09-01', endDate: '3000-06-30' };
    const group = {
      id: '01a2c40f-0000-7000-8000-000000000008', teacher: { id: teacher.id, fullName: 'Mariam Adel' }, name: 'Prep 3 B', grade: 'PREP_3', place: 'CENTER', center: { id: '01a2c40f-0000-7000-8000-000000000003', name: 'Nile Center' }, seats: 12, studentCount: 1,
      price: { grade: 'PREP_3', place: 'CENTER', oneSession: 180, severalSessions: 170, term: 150, fullYear: 135 },
      slots: [
        { day: 'SATURDAY', date: null, startTime: '17:00', minutes: 90 },
        { day: 'MONDAY', date: '2026-01-05', startTime: '09:30', minutes: 60 },
      ],
    };
    const show = async (...permissions: Permission[]) => {
      await openTeacher(...permissions);
      await reply('/api/users/01a2c40f-0000-7000-8000-000000000007/seasons', [later, open, saved]);
      await reply('/api/users/01a2c40f-0000-7000-8000-000000000007/seasons/01a2c40f-0000-7000-8000-000000000005', seasonWith(open, [group]));
    };
    const card = () => harness.routeNativeElement!.querySelector('app-seasons-card')!;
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
    await reply('/api/users/01a2c40f-0000-7000-8000-000000000007/groups/01a2c40f-0000-7000-8000-000000000008', groupWith(group, [student], { attendedCount: 5, sessionCount: 6, quizAverage: 8.3 }));
    expect(words()).toContain('Yara Hisham Pays for a term · 150 EGP per session');
    expect(words()).toContain('Paid in cash');
    expect(words()).toContain('Came to 5 of 6 · Quiz average 8.3 out of 10');

    const box = card().querySelector('select')!;
    box.selectedIndex = 2;
    box.dispatchEvent(new Event('change'));
    await settle();
    harness.detectChanges();
    await reply('/api/users/01a2c40f-0000-7000-8000-000000000007/seasons/01a2c40f-0000-7000-8000-000000000004', seasonWith(saved, []));
    expect(words()).toContain('No groups in this season yet.');
  });

  it('shows a center the groups its teacher has there', async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['CENTER'], permissions: ['MY_CENTER_READ', 'MY_STUDENTS_READ'] } as unknown as User);
    await harness.navigateByUrl('/my-teachers/01a2c40f-0000-7000-8000-000000000007');
    const profile = { about: null, yearsOfExperience: null, takingNewStudents: true, grades: [], subjects: [] };
    await reply('/api/me/center/teachers/01a2c40f-0000-7000-8000-000000000007', { id: '01a2c40f-0000-7000-8000-000000000007', fullName: 'Mariam Adel', profile, prices: [] });
    const season = { id: '01a2c40f-0000-7000-8000-000000000005', startDate: '2021-09-01', endDate: '2999-06-30', status: 'OPEN', groupCount: 1, studentCount: 2 };
    const group = { id: '01a2c40f-0000-7000-8000-000000000008', teacher: { id: teacher.id, fullName: 'Mariam Adel' }, name: 'Prep 3 B', grade: 'PREP_3', place: 'CENTER', center: null, seats: 12, studentCount: 2, price: null, slots: ['12:00', '14:00', '16:00', '18:00'].map((startTime) => ({ day: 'FRIDAY', date: null, startTime, minutes: 120 })) };
    await reply('/api/me/center/teachers/01a2c40f-0000-7000-8000-000000000007/seasons', [season]);
    await reply('/api/me/center/teachers/01a2c40f-0000-7000-8000-000000000007/seasons/01a2c40f-0000-7000-8000-000000000005', seasonWith(season, [group]));
    const card = harness.routeNativeElement!.querySelector('app-seasons-card')!;
    // The table shows only the first few, and the details show all.
    expect(card.querySelector('tbody')!.textContent).toContain('+1 more');
    expect(card.querySelector('tbody')!.textContent).not.toMatch(/6:00 pm/i);
    card.querySelector<HTMLButtonElement>('tbody button')!.click();
    await settle();
    harness.detectChanges();
    await reply('/api/me/center/teachers/01a2c40f-0000-7000-8000-000000000007/groups/01a2c40f-0000-7000-8000-000000000008', groupWith(group, [{ kind: 'CHILD', id: '01a2c40f-0000-7000-8000-000000000009', fullName: 'Yara Hisham', paysFor: 'TERM', paidInCash: false, pricePerSession: null }]));
    expect(card.textContent).toContain('Yara Hisham');
    expect(card.querySelector('dialog')!.textContent).toMatch(/Friday 6:00 pm, 120 minutes/i);
    expect(card.querySelector('li a')!.getAttribute('href')).toBe('/my-students/CHILD/01a2c40f-0000-7000-8000-000000000009');
  });

  it('shows the groups and seasons of a student to an admin and a center', async () => {
    const joined = {
      teacher: { id: '01a2c40f-0000-7000-8000-000000000007', fullName: 'Mariam Adel', subjects: [] },
      season: { id: '01a2c40f-0000-7000-8000-000000000005', startDate: '2021-09-01', endDate: '2999-06-30', status: 'OPEN' },
      group: { id: '01a2c40f-0000-7000-8000-000000000008', teacher: { id: teacher.id, fullName: 'Mariam Adel' }, name: 'Prep 3 B', grade: 'PREP_3', place: 'CENTER', center: { id: '01a2c40f-0000-7000-8000-000000000003', name: 'Nile Center' }, seats: 12, studentCount: 2, price: null, slots: [{ day: 'FRIDAY', date: null, startTime: '18:00', minutes: 120 }] },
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
      season: { id: '01a2c40f-0000-7000-8000-000000000003', startDate: '2020-09-01', endDate: '2021-06-30', status: 'SAVED' },
    };
    await reply('/api/children/01a2c40f-0000-7000-8000-000000000009/study-groups', [joined, older]);
    check('/users/01a2c40f-0000-7000-8000-000000000007');
    const box = card().querySelector('select')!;
    expect([...box.options].map((it) => it.textContent!.trim())).toEqual([
      'All seasons', '1 Sept 2021 – 30 Jun 2999 · Mariam Adel', '1 Sept 2020 – 30 Jun 2021 · Tarek Fouad',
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
      await reply(url, groupWith(joined.group, [other]));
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
    expect(card().querySelectorAll('select option').length).toBe(2); // Also with one season, so the filter is always in its place.
    expect(await openGroup('/api/me/center/teachers/01a2c40f-0000-7000-8000-000000000007/groups/01a2c40f-0000-7000-8000-000000000008')).toBe('/my-students/CHILD/01a2c40f-0000-7000-8000-000000000010');
    // Not on the center's own list, so there is nothing to remove.
    expect(buttons()).toEqual([]);
  });

  it('shows the sessions a teacher held and who came, to an admin and a center', async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    const teacherId = '01a2c40f-0000-7000-8000-000000000007';
    const id = '01a2c40f-0000-7000-8000-000000000011';
    const held = {
      id, seasonId: '01a2c40f-0000-7000-8000-000000000005', group: { id: '01a2c40f-0000-7000-8000-000000000008', name: 'Prep 3 B' }, grade: 'PREP_3', place: 'CENTER',
      center: { id: '01a2c40f-0000-7000-8000-000000000003', name: 'Nile Center' }, date: '2026-01-05', startTime: '17:00', minutes: 90, status: 'ENDED',
      startedAt: '2026-01-05T15:02:00Z', endedAt: '2026-01-05T16:31:00Z', studentCount: 3, presentCount: 1, lateCount: 1, absentCount: 1,
      quizTitle: 'Fractions', quizAverage: 7.5, topic: 'Fractions', homework: 'Page 12', homeworkDue: '2026-01-12', reportSentAt: '2026-01-05T17:00:00Z',
    };
    const student = { kind: 'CHILD', id: '01a2c40f-0000-7000-8000-000000000009', fullName: 'Yara Hisham', paysFor: 'TERM', pricePerSession: 150, attendance: 'LATE', note: 'Bus was late', mark: 7, behavior: 'GREAT', behaviorNote: 'Helped others', homeworkStatus: 'MISSING', homeworkNote: 'Forgot page 13', parentNote: 'Well done' };
    const card = () => harness.routeNativeElement!.querySelector('app-sessions-card')!;
    const words = () => card().textContent!.replace(/\s+/g, ' ');
    const page = { items: [held], page: 0, size: 10, totalItems: 11, totalPages: 2 };
    const openDetails = async (url: string) => {
      card().querySelector<HTMLButtonElement>('tbody button')!.click();
      await settle();
      harness.detectChanges();
      await reply(url, { session: held, students: [student, { ...student, id: '01a2c40f-0000-7000-8000-000000000010', fullName: 'Omar Sayed', attendance: null, note: null, mark: null, behavior: null, behaviorNote: null, homeworkStatus: null, homeworkNote: null, parentNote: null }] });
      expect(words()).toMatch(/Nile Center.*Yara Hisham Pays for a term · 150 EGP per session Quiz 7 out of 10 · Behavior: Great, Helped others\s*Homework: Partly done, Forgot page 13\s*Bus was late\s*Note to the parent: Well done\s*Late.*Omar Sayed.*Not taken yet/i);
      expect(words().split('Omar Sayed')[1]).not.toMatch(/Behavior|Homework:/);
      expect(words()).toMatch(/Quiz average 7.5 out of 10.*Homework\s*Page 12\s*due 12 Jan 2026/i);
      return card().querySelector('li a')?.getAttribute('href');
    };

    await openTeacher('USER_READ');
    await reply(`/api/users/${teacherId}/sessions`, page);
    expect(words()).toMatch(/Prep 3 B\s*PREP_3\s*5 Jan 2026\s*5:00 pm\s*2 of 3\s*Ended/i);
    // Without permission to see who learns with whom, there are only the numbers.
    expect(card().querySelector('tbody button')).toBeNull();

    await harness.navigateByUrl('/subjects');
    await openTeacher('USER_READ', 'MEMBERSHIP_READ', 'CHILD_READ');
    await reply(`/api/users/${teacherId}/sessions`, page);
    expect(await openDetails(`/api/users/${teacherId}/sessions/${id}`)).toBe('/children/01a2c40f-0000-7000-8000-000000000009');
    [...card().querySelectorAll<HTMLButtonElement>('app-pager button')].find((it) => it.textContent === 'Next')!.click();
    await settle();
    harness.detectChanges();
    const next = server.expectOne((request) => request.url === `/api/users/${teacherId}/sessions`);
    expect(next.request.params.get('page')).toBe('1');
    next.flush(ok({ ...page, items: [], page: 1 }));

    TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['CENTER'], permissions: ['MY_CENTER_READ', 'MY_STUDENTS_READ'] } as unknown as User);
    await harness.navigateByUrl(`/my-teachers/${teacherId}`);
    const profile = { about: null, yearsOfExperience: null, takingNewStudents: true, grades: [], subjects: [] };
    await reply(`/api/me/center/teachers/${teacherId}`, { id: teacherId, fullName: 'Mariam Adel', profile, prices: [] });
    await reply(`/api/me/center/teachers/${teacherId}/sessions`, page);
    expect(await openDetails(`/api/me/center/teachers/${teacherId}/sessions/${id}`)).toBe('/my-students/CHILD/01a2c40f-0000-7000-8000-000000000009');
  });

  describe('lists of all groups and sessions', () => {
    const center = { id: '01a2c40f-0000-7000-8000-000000000003', name: 'Nile Center' };
    const who = { id: teacher.id, fullName: 'Mariam Adel' };
    const seasonId = '01a2c40f-0000-7000-8000-000000000005';
    const pageOf = (...items: unknown[]) => ({ items, page: 0, size: 10, totalItems: items.length, totalPages: 1 });
    const signIn = (...permissions: Permission[]) => TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: [permissions.includes('MY_CENTER_READ') ? 'CENTER' : 'ADMIN'], permissions } as unknown as User);
    const signInTeacher = (...permissions: Permission[]) => TestBed.inject(Auth).user.set({ id: who.id, roles: ['TEACHER'], permissions } as unknown as User);
    const words = () => text()!.replace(/\s+/g, ' ');
    const links = () => [...harness.routeNativeElement!.querySelectorAll('tbody a')].map((it) => it.getAttribute('href'));
    const press = async (selector: string) => {
      harness.routeNativeElement!.querySelector<HTMLButtonElement>(selector)!.click();
      await settle();
      harness.detectChanges();
    };

    beforeEach(() => { HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; }; });

    it('lists the groups with their teacher, season and slots, and leads to where they are changed', async () => {
      const slot = (id: string, weekday: string) => ({ id, weekday, onlyOn: null, startTime: '17:00', minutes: 90 });
      const group = {
        id: '01a2c40f-0000-7000-8000-000000000008', seasonId, teacher: who, name: 'Prep 3 B', grade: 'PREP_3', place: 'CENTER', center, seats: 12, studentCount: 3, price: null,
        slots: [slot('s1', 'SUNDAY'), slot('s2', 'TUESDAY'), slot('s3', 'THURSDAY')],
      };
      const season = { id: seasonId, startDate: '2026-01-01', endDate: '2026-06-30', status: 'OPEN' };
      const own = { group, season, seasonCenter: null, progress: { sessionCount: 4, attendancePercent: 75 } };
      const ofCenter = { ...own, group: { ...group, id: '01a2c40f-0000-7000-8000-000000000018', name: 'Center group' }, seasonCenter: center };
      const saved = { ...ofCenter, group: { ...group, id: '01a2c40f-0000-7000-8000-000000000028', name: 'Old group' }, season: { ...season, status: 'SAVED' } };

      signIn('USER_READ', 'SEASON_UPDATE', 'CENTER_READ', 'MEMBERSHIP_READ');
      await harness.navigateByUrl('/groups?q=prep&grade=PREP_3&status=OPEN');
      const { params } = server.expectOne((request) => request.url === '/api/groups').request;
      expect(params.toString()).toBe('size=10&search=prep&grade=PREP_3&status=OPEN');
      await harness.navigateByUrl('/groups');
      await reply('/api/groups', pageOf(own, ofCenter, saved));
      expect(words()).toMatch(/Prep 3 B.*Mariam Adel.*Nile Center.*1 Jan 2026 – 30 Jun 2026.*Open.*\+1 more.*3 of 12.*4.*75% came/i);
      expect(links()).toEqual([
        `/users/${who.id}`, `/users/${who.id}?season=${seasonId}`, `/users/${who.id}`, `/centers/${center.id}?season=${seasonId}`, `/users/${who.id}`,
      ]);
      await press('tbody button');
      server.expectOne((request) => request.url === `/api/users/${who.id}/groups/${group.id}`);

      signIn('MY_CENTER_READ', 'MY_CENTER_UPDATE', 'MY_STUDENTS_READ');
      await harness.navigateByUrl('/my-groups');
      await reply('/api/me/center/groups', pageOf(own, ofCenter));
      // A group in the teacher's own season is only shown to the center.
      expect(links()).toEqual([`/my-teachers/${who.id}`, `/my-teachers/${who.id}`, `/my-seasons?season=${seasonId}`]);
      await press('tbody button');
      server.expectOne((request) => request.url === `/api/me/center/groups/${group.id}`);

      signInTeacher('MY_SEASONS_READ');
      await harness.navigateByUrl('/teaching/groups?q=prep');
      expect(server.expectOne((request) => request.url === '/api/me/teacher/groups').request.params.get('search')).toBe('prep');
      await harness.navigateByUrl('/teaching/groups');
      await reply('/api/me/teacher/groups', pageOf(own, saved));
      expect(words()).toMatch(/Prep 3 B.*Nile Center.*3 of 12/i);
      // It is all theirs, and they change it in the app.
      expect(words()).not.toContain('Mariam Adel');
      expect(links()).toEqual([]);
      await press('tbody button');
      await reply(`/api/me/teacher/groups/${group.id}`, groupWith(group, [{ kind: 'CHILD', id: 'c1', fullName: 'Yara Hisham', paysFor: 'TERM', pricePerSession: 150, paidInCash: false }]));
      const open = harness.routeNativeElement!.querySelector('app-group-dialog')!;
      expect(open.textContent).toContain('Yara Hisham');
      expect(open.querySelector('a')).toBeNull();
      await press('app-season-filter button');
      server.expectOne((request) => request.url === '/api/me/teacher/groups/seasons');
    });

    it('lists the sessions by day and status, and shows who came', async () => {
      const session = {
        id: '01a2c40f-0000-7000-8000-000000000011', seasonId, group: { id: '01a2c40f-0000-7000-8000-000000000008', name: 'Prep 3 B' }, grade: 'PREP_3', place: 'CENTER', center,
        date: '2026-01-05', startTime: '17:00', minutes: 90, status: 'RUNNING', startedAt: '2026-01-05T15:02:00Z', endedAt: null, studentCount: 3, presentCount: 1, lateCount: 1, absentCount: 0,
        quizTitle: null, quizAverage: null, topic: null, homework: null, homeworkDue: null, reportSentAt: null,
      };
      const row = { session, teacher: who };
      const student = { kind: 'CHILD', id: '01a2c40f-0000-7000-8000-000000000009', fullName: 'Yara Hisham', paysFor: 'TERM', pricePerSession: 150, attendance: 'LATE', note: null, mark: null, behavior: null, behaviorNote: null, homeworkStatus: null, homeworkNote: null, parentNote: null };

      signIn('USER_READ');
      await harness.navigateByUrl('/sessions?grade=PREP_3&status=RUNNING&from=2026-01-01&to=2026-01-31');
      const { params } = server.expectOne((request) => request.url === '/api/sessions').request;
      expect(params.toString()).toBe('size=10&grade=PREP_3&status=RUNNING&from=2026-01-01&to=2026-01-31');
      await harness.navigateByUrl('/sessions');
      await reply('/api/sessions', pageOf(row));
      expect(words()).toMatch(/Prep 3 B.*Mariam Adel.*5 Jan 2026.*5:00 pm.*2 of 3.*Running/i);
      expect(harness.routeNativeElement!.querySelector('tbody button')).toBeNull();

      signIn('MY_CENTER_READ', 'MY_STUDENTS_READ');
      await harness.navigateByUrl('/my-sessions');
      await reply('/api/me/center/sessions', pageOf(row));
      await press('tbody button');
      await reply(`/api/me/center/sessions/${session.id}`, { session, students: [student] });
      expect(harness.routeNativeElement!.querySelector('app-session-dialog')!.textContent).toContain('Yara Hisham');

      signIn('USER_READ', 'MEMBERSHIP_READ');
      await harness.navigateByUrl('/sessions');
      await reply('/api/sessions', pageOf(row));
      await press('tbody button');
      server.expectOne((request) => request.url === `/api/users/${who.id}/sessions/${session.id}`);

      signInTeacher('MY_SESSIONS_READ');
      await harness.navigateByUrl('/teaching/sessions');
      await reply('/api/me/teacher/sessions', pageOf(session));
      expect(words()).toMatch(/Prep 3 B.*Nile Center.*5 Jan 2026.*2 of 3.*Running/i);
      expect(links()).toEqual([]);
      await press('tbody button');
      await reply(`/api/me/teacher/sessions/${session.id}`, { session, students: [student, { ...student, kind: 'USER', id: 'u1', fullName: 'Ziad Hassan' }] });
      const open = harness.routeNativeElement!.querySelector('app-session-dialog')!;
      expect(open.textContent).toContain('Ziad Hassan');
      expect(open.querySelector('a')).toBeNull();
    });

    it('limits both lists to one season, which is searched for', async () => {
      const season = { season: { id: seasonId, startDate: '2026-01-01', endDate: '2026-06-30', status: 'OPEN' }, center: null, teacher: who };
      const button = () => harness.routeNativeElement!.querySelector<HTMLButtonElement>('app-season-filter button')!;
      signIn('USER_READ');
      for (const list of ['groups', 'sessions']) {
        await harness.navigateByUrl(`/${list}`);
        await reply(`/api/${list}`, pageOf());
        expect(button().textContent).toContain('All seasons');
        await press('app-season-filter button');
        await reply('/api/groups/seasons', pageOf(season));
        await press('app-season-filter .choices button');
        expect(TestBed.inject(Router).url).toBe(`/${list}?season=${seasonId}`);
        expect(server.expectOne((request) => request.url === `/api/${list}`).request.params.get('seasonId')).toBe(seasonId);
        const named = server.expectOne((request) => request.url === '/api/groups/seasons');
        expect(named.request.params.get('id')).toBe(seasonId);
        named.flush(ok(pageOf(season)));
        await settle();
        harness.detectChanges();
        expect(button().textContent!.replace(/\s+/g, ' ')).toContain('Season: Mariam Adel, 1 Jan 2026 – 30 Jun 2026');
        await press('app-season-filter [aria-label="All seasons"]');
        expect(TestBed.inject(Router).url).toBe(`/${list}`);
        await harness.navigateByUrl('/shell');
      }
      signIn('MY_CENTER_READ');
      await harness.navigateByUrl(`/my-groups?season=${seasonId}`);
      server.expectOne((request) => request.url === '/api/me/center/groups/seasons');
    });

    it('has them in the menu of admins and centers', async () => {
      const menu = () => [...harness.routeNativeElement!.querySelectorAll('nav a')].map((it) => it.getAttribute('href')).filter((it) => /groups|sessions/.test(it!));
      signIn('USER_READ');
      await harness.navigateByUrl('/shell');
      expect(menu()).toEqual(['/groups', '/sessions']);
      signIn('MY_CENTER_READ');
      harness.detectChanges();
      expect(menu()).toEqual(['/my-groups', '/my-sessions']);
      signInTeacher('MY_SEASONS_READ', 'MY_SESSIONS_READ');
      harness.detectChanges();
      expect(menu()).toEqual(['/teaching/groups', '/teaching/sessions']);
    });
  });

  describe('managing seasons', () => {
    const base = { id: '01a2c40f-0000-7000-8000-000000000005', center: null as object | null, startDate: '2021-09-01', endDate: '2999-06-30', status: 'OPEN', groupCount: 1, studentCount: 0 };
    const nile = { id: '01a2c40f-0000-7000-8000-000000000003', name: 'Nile Center' };
    const noon = { id: '01a2c40f-0000-7000-8000-000000000021', day: 'SUNDAY', date: null, startTime: '12:00', minutes: 90 };
    const later = { ...noon, id: '01a2c40f-0000-7000-8000-000000000022', startTime: '15:30' };
    const group = {
      id: '01a2c40f-0000-7000-8000-000000000008', teacher: { id: teacher.id, fullName: 'Mariam Adel' }, name: 'Prep 3 B', grade: 'PREP_3', place: 'CENTER',
      center: nile, seats: 12, studentCount: 0, price: null, slots: [noon],
    };
    const slots = [{ ...noon, group: { id: group.id, name: group.name } }, { ...later, group: null }];
    const page = () => harness.routeNativeElement!;
    const words = () => page().textContent!.replace(/\s+/g, ' ');
    const click = async (label: string, within: Element = page()) => {
      [...within.querySelectorAll('button')].find((it) => it.textContent!.trim() === label || it.getAttribute('aria-label') === label)!.click();
      await settle();
      harness.detectChanges();
    };
    const sent = (method: string, url: string) => server.expectOne((request) => request.method === method && request.url === url);
    const type = (selector: string, value: string) => {
      const box = page().querySelector<HTMLInputElement>(selector)!;
      box.value = value;
      for (const name of ['input', 'change']) box.dispatchEvent(new Event(name));
    };
    const submit = async (dialog: string) => {
      await settle();
      harness.detectChanges();
      page().querySelector<HTMLButtonElement>(`${dialog} .btn-primary`)!.click();
      await settle();
    };
    const signIn = (role: string, ...permissions: Permission[]) =>
      TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: [role], permissions } as unknown as User);
    /** After each change the season is loaded again. */
    const load = async (url: string, season: object) => {
      await reply(`${url}/seasons`, [season]);
      await reply(`${url}/seasons/${base.id}`, seasonWith(season, [group], { sessionCount: 4, attendancePercent: 90 }));
      await reply(`${url}/seasons/${base.id}/slots`, slots);
    };

    beforeEach(() => {
      HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
      HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
    });

    it('lets a center make a season with slots, groups and students', async () => {
      const url = '/api/me/center';
      const season = { ...base, center: nile };
      // Without permission to change the center there is only something to read.
      signIn('CENTER', 'MY_CENTER_READ');
      await harness.navigateByUrl('/my-seasons');
      await load(url, season);
      expect(page().querySelector('tbody')!.textContent!.replace(/\s+/g, ' ')).toMatch(/Prep 3 B.*Mariam Adel.*Sunday 12:00 pm, 90 minutes, every week.*0 of 12.*4.*90% came/i);
      expect(words()).toMatch(/1 free of 2.*Prep 3 B.*Sunday 3:30 pm, 90 minutes, every week free/i);
      expect([...page().querySelectorAll('section button')].map((it) => it.textContent!.trim())).toEqual(['Prep 3 B', 'Details']);

      await harness.navigateByUrl('/subjects');
      signIn('CENTER', 'MY_CENTER_READ', 'MY_CENTER_UPDATE', 'MY_STUDENTS_READ', 'MY_STUDENTS_UPDATE');
      await harness.navigateByUrl('/my-seasons');
      await reply(`${url}/seasons`, []);
      expect(words()).toContain('No seasons yet.');
      await click('Add season');
      type('#season-start', '2021-09-01');
      type('#season-end', '2999-06-30');
      await submit('app-season-dialog');
      const added = sent('POST', `${url}/seasons`);
      expect(added.request.body).toEqual({ startDate: '2021-09-01', endDate: '2999-06-30' });
      added.flush(ok(season));
      await settle();
      await load(url, season);

      await click('Add slots');
      type('app-slots-dialog input[type=time]', '17:00');
      await settle();
      harness.detectChanges();
      await click('Add a time');
      type('app-slots-dialog div:nth-of-type(2) > input[type=time]', '19:00');
      await submit('app-slots-dialog');
      const more = sent('POST', `${url}/seasons/${base.id}/slots`);
      const weekly = { day: 'SATURDAY', date: null, startTime: '17:00', minutes: 90 };
      expect(more.request.body).toEqual({ slots: [weekly, { ...weekly, startTime: '19:00' }] });
      more.flush(ok([]));
      await settle();
      await load(url, season);

      // Editing sends the whole group, without its teacher. Only free slots and its own can be chosen.
      await click('Edit: Prep 3 B');
      await reply(`${url}/teachers/${teacher.id}`, { id: teacher.id, fullName: 'Mariam Adel', profile: { grades: ['PREP_2'], subjects: [] }, prices: [] });
      const boxes = [...page().querySelectorAll<HTMLInputElement>('app-save-group-dialog input[type=checkbox]')];
      expect(boxes.map((it) => it.checked)).toEqual([true, false]);
      boxes[1].click();
      await submit('app-save-group-dialog');
      const edited = sent('PATCH', `${url}/groups/${group.id}`);
      expect(edited.request.body).toEqual({ name: 'Prep 3 B', grade: 'PREP_3', seats: 12, slotIds: [noon.id, later.id] });
      edited.flush(ok(group));
      await settle();
      await load(url, season);

      await click('Students: Prep 3 B');
      const yara = { kind: 'CHILD', id: '01a2c40f-0000-7000-8000-000000000009', fullName: 'Yara Hisham', grade: 'PREP_3', paysFor: 'TERM', paidInCash: false, pricePerSession: 150 };
      await reply(`${url}/groups/${group.id}`, groupWith(group, [yara]));
      await click('Remove from the group: Yara Hisham');
      const students = sent('PUT', `${url}/groups/${group.id}/students`);
      expect(students.request.body).toEqual({ students: [] });
      students.flush(ok(groupWith(group, [])));
      await settle();
      harness.detectChanges();
      await settle();
      await reply(`${url}/groups/${group.id}`, groupWith(group, []));
      expect(page().querySelector('app-group-students-dialog')!.textContent).toContain('No students');
    });

    it('lets an admin manage the seasons of a teacher, but not those of a center there', async () => {
      const url = `/api/users/${teacher.id}`;
      await openTeacher('USER_READ', 'SEASON_UPDATE', 'CENTER_READ', 'MEMBERSHIP_READ', 'MEMBERSHIP_UPDATE');
      await load(url, base);
      await click('Add group');
      for (const it of server.match((request) => request.url === `${url}/teacher-profile`)) it.flush(ok({ about: null, yearsOfExperience: null, takingNewStudents: true, grades: ['PREP_3'], subjects: [] }));
      for (const it of server.match((request) => request.url === `${url}/places-and-prices`)) it.flush(ok({ places: [{ place: 'CENTER', centers: [nile], address: null, maxDistanceKm: null }], prices: [] }));
      await settle();
      harness.detectChanges();
      type('#group-form-name', 'Evening');
      for (const [selector, index] of [['#group-form-grade', 0], ['#group-form-place', 0]] as const) {
        const box = page().querySelector<HTMLSelectElement>(selector)!;
        box.selectedIndex = index;
        box.dispatchEvent(new Event('change'));
      }
      await settle();
      harness.detectChanges();
      const center = page().querySelector<HTMLSelectElement>('#group-form-center')!;
      center.selectedIndex = 0;
      center.dispatchEvent(new Event('change'));
      page().querySelector<HTMLInputElement>('app-save-group-dialog input[type=checkbox]')!.click();
      await submit('app-save-group-dialog');
      const added = sent('POST', `${url}/seasons/${base.id}/groups`);
      expect(added.request.body).toEqual({ name: 'Evening', grade: 'PREP_3', seats: 12, slotIds: [later.id], place: 'CENTER', centerId: nile.id });
      added.flush(ok(group));
      await settle();
      await load(url, base);

      await click('Delete: Sunday 3:30 pm, 90 minutes, every week');
      expect(words()).toContain('Delete this slot?');
      await click('Delete', page().querySelector('dialog[aria-labelledby=delete-from-season-title]')!);
      sent('DELETE', `${url}/slots/${later.id}`).flush(ok(null));
      await settle();
      await reply(`${url}/seasons`, [{ ...base, center: nile }]);
      await reply(`${url}/seasons/${base.id}`, seasonWith({ ...base, center: nile }, [group]));
      expect(words()).toContain('It is changed on the page of the center. Open center');
      const labels = [...page().querySelectorAll('app-seasons-card section button')].map((it) => it.textContent!.trim());
      expect(labels).toEqual(['Add season', 'Prep 3 B', 'Details']);
    });

    it('asks for the times of a new group first when no slot is free', async () => {
      const url = `/api/users/${teacher.id}`;
      await openTeacher('USER_READ', 'SEASON_UPDATE');
      await reply(`${url}/seasons`, [base]);
      await reply(`${url}/seasons/${base.id}`, seasonWith(base, [group]));
      await reply(`${url}/seasons/${base.id}/slots`, [slots[0]]);
      await click('Add group');
      const open = (dialog: string) => page().querySelector<HTMLDialogElement>(`${dialog} dialog`)!.open;
      expect([open('app-slots-dialog'), open('app-save-group-dialog')]).toEqual([true, false]);
      expect(page().querySelector('app-slots-dialog')!.textContent).toContain('All slots are taken.');
      type('app-slots-dialog input[type=time]', '17:00');
      await submit('app-slots-dialog');
      sent('POST', `${url}/seasons/${base.id}/slots`).flush(ok([]));
      await settle();
      harness.detectChanges();
      expect([open('app-slots-dialog'), open('app-save-group-dialog')]).toEqual([false, true]);
      await load(url, base);
      expect(page().querySelectorAll('app-save-group-dialog input[type=checkbox]').length).toBe(1);

      // Slots alone do not lead to a group.
      page().querySelector<HTMLDialogElement>('app-save-group-dialog dialog')!.close();
      await click('Add slots');
      expect(page().querySelector('app-slots-dialog')!.textContent).not.toContain('All slots are taken.');
      type('app-slots-dialog input[type=time]', '19:00');
      await submit('app-slots-dialog');
      sent('POST', `${url}/seasons/${base.id}/slots`).flush(ok([]));
      await settle();
      expect(open('app-save-group-dialog')).toBe(false);
    });

    it('lets an admin manage the seasons of a center', async () => {
      const url = `/api/centers/${nile.id}`;
      signIn('ADMIN', 'CENTER_READ', 'SEASON_UPDATE');
      await harness.navigateByUrl(`/centers/${nile.id}`);
      await reply(url, { ...nile, address: null, lat: null, lng: null, active: true, media: [], teacherCount: 1, studentCount: 0, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });
      await load(url, { ...base, center: nile });
      expect(page().querySelector('app-seasons-card tbody a')!.getAttribute('href')).toBe(`/users/${teacher.id}`);
      await click('Edit: Sunday 12:00 pm, 90 minutes, every week');
      expect(words()).toContain('This group moves too: Prep 3 B.');
      type('app-slots-dialog input[type=time]', '13:00');
      await submit('app-slots-dialog');
      const moved = sent('PUT', `${url}/slots/${noon.id}`);
      expect(moved.request.body).toEqual({ day: 'SUNDAY', date: null, startTime: '13:00', minutes: 90 });
    });
  });

  it('searches the students of a teacher and filters them by grade', async () => {
    const url = `/api/users/${teacher.id}/students`;
    const yara = { kind: 'CHILD', id: '01a2c40f-0000-7000-8000-000000000009', fullName: 'Yara Hisham', grade: 'PREP_3', managedBy: 'Hoda Hisham' };
    const pageOf = (items: object[], totalPages = 1) => ({ items, page: 0, size: 20, totalItems: items.length, totalPages });
    await openTeacher('USER_READ', 'MEMBERSHIP_READ');
    for (const it of server.match((request) => request.url.endsWith('/options') || request.url.includes('/grades'))) it.flush(ok([{ code: 'PREP_2', name: 'Prep 2' }, { code: 'PREP_3', name: 'Prep 3' }]));
    const asked = async (items: object[]) => {
      await settle();
      const request = server.expectOne((it) => it.url === url);
      request.flush(ok(pageOf(items)));
      await settle();
      harness.detectChanges();
      return Object.fromEntries(request.request.params.keys().map((key) => [key, request.request.params.get(key)]));
    };
    const card = () => harness.routeNativeElement!.querySelector('app-students-card')!;
    expect(await asked([yara])).toEqual({ size: '20' });
    expect(card().querySelector('h2')!.textContent).toContain('· 1');

    const grade = card().querySelector('select')!;
    grade.value = 'PREP_2';
    grade.dispatchEvent(new Event('change'));
    harness.detectChanges();
    // The rows stay until the answer is there.
    expect(card().textContent).toContain('Yara Hisham');
    expect(await asked([])).toEqual({ size: '20', grade: 'PREP_2' });
    expect(card().textContent).toContain('Nothing matches');

    const search = card().querySelector<HTMLInputElement>('input[type=search]')!;
    search.value = ' yara ';
    search.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 350));
    harness.detectChanges();
    expect(await asked([])).toEqual({ size: '20', grade: 'PREP_2', search: 'yara' });
    [...card().querySelectorAll('button')].find((it) => it.textContent!.trim() === 'Clear filters')!.click();
    harness.detectChanges();
    // The filters stay while all students load again.
    expect(card().querySelector('input[type=search]')).toBe(search);
    expect(card().textContent).toContain('Nothing matches');
    expect(await asked([yara])).toEqual({ size: '20' });
    expect(card().querySelector('input[type=search]')).toBe(search);
    expect(card().querySelector<HTMLInputElement>('input[type=search]')!.value).toBe('');
  });

  it('filters the sessions of a teacher by group, grade and day', async () => {
    const url = `/api/users/${teacher.id}/sessions`;
    const held = { id: '01a2c40f-0000-7000-8000-000000000011', group: { id: '01a2c40f-0000-7000-8000-000000000008', name: 'Prep 3 B' }, grade: 'PREP_3', date: '2026-01-05', startTime: '17:00', status: 'ENDED', studentCount: 3, presentCount: 1, lateCount: 1 };
    await openTeacher('USER_READ');
    for (const it of server.match((request) => request.url === '/api/grades/options')) it.flush(ok([{ code: 'PREP_2', name: 'Prep 2' }, { code: 'PREP_3', name: 'Third prep' }]));
    const asked = async (items: object[], totalItems = items.length) => {
      await settle();
      const request = server.expectOne((it) => it.url === url);
      request.flush(ok({ items, page: 0, size: 10, totalItems, totalPages: 1 + Math.floor(totalItems / 11) }));
      await settle();
      harness.detectChanges();
      return request.request.params.toString();
    };
    const card = () => harness.routeNativeElement!.querySelector('app-sessions-card')!;
    const choose = (selector: string, value: string, event = 'change') => {
      const box = card().querySelector<HTMLInputElement>(selector)!;
      box.value = value;
      box.dispatchEvent(new Event(event));
      harness.detectChanges();
    };
    expect(await asked([held], 984)).toBe('size=10');
    expect(card().querySelector('h2')!.textContent).toContain('· 984');
    expect(card().querySelector('tbody')!.textContent).toContain('Third prep');
    choose('select', 'PREP_3');
    expect(await asked([held])).toBe('size=10&grade=PREP_3');
    choose('input[type=date]', '2026-01-01');
    expect(await asked([held])).toBe('size=10&grade=PREP_3&from=2026-01-01');
    choose('label:nth-of-type(2) input[type=date]', '2026-01-31');
    expect(await asked([held])).toBe('size=10&grade=PREP_3&from=2026-01-01&to=2026-01-31');
    choose('input[type=search]', 'zzz', 'input');
    await new Promise((resolve) => setTimeout(resolve, 350));
    harness.detectChanges();
    expect(await asked([])).toBe('size=10&search=zzz&grade=PREP_3&from=2026-01-01&to=2026-01-31');
    const box = card().querySelector('input[type=search]');
    [...card().querySelectorAll('button')].find((it) => it.textContent!.trim() === 'Clear filters')!.click();
    harness.detectChanges();
    // The filters stay while all sessions load again.
    expect(card().querySelector('input[type=search]')).toBe(box);
    expect(card().textContent).not.toContain('No sessions yet');
    expect(await asked([held], 984)).toBe('size=10');
    expect(card().querySelector('input[type=search]')).toBe(box);
  });

  it('shows the attendance of a student to an admin and a center', async () => {
    const came = {
      id: '01a2c40f-0000-7000-8000-000000000011', seasonId: '01a2c40f-0000-7000-8000-000000000005', teacher: { id: '01a2c40f-0000-7000-8000-000000000007', fullName: 'Mariam Adel', subjects: [] },
      group: { id: '01a2c40f-0000-7000-8000-000000000008', name: 'Prep 3 B' }, date: '2026-01-05', startTime: '17:00', minutes: 90, status: 'ENDED', attendance: 'ABSENT', note: 'Ill',
      mark: 6, behavior: 'NEEDS_CARE', behaviorNote: 'Talked a lot', homeworkStatus: 'NOT_DONE', homeworkNote: 'Was ill', parentNote: null, topic: null, homework: null, homeworkDue: null, reportSentAt: null,
    };
    const history = { presentCount: 12, lateCount: 2, absentCount: 1, quizAverage: 7.2, sessions: { items: [came], page: 0, size: 10, totalItems: 15, totalPages: 2 } };
    const card = () => harness.routeNativeElement!.querySelector('app-attendance-card')!;
    const check = (teacherLink: string) => {
      const words = card().textContent!.replace(/\s+/g, ' ');
      expect(words).toMatch(/Present: 12\s*Late: 2\s*Absent: 1\s*Quiz average: 7.2 out of 10.*Prep 3 B\s*Mariam Adel\s*5 Jan 2026\s*5:00 pm\s*Absent\s*Ill\s*6 out of 10\s*Needs care\s*Talked a lot\s*Not done\s*Was ill/i);
      expect(card().querySelector('a')!.getAttribute('href')).toBe(teacherLink);
    };
    TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['ADMIN'], permissions: ['CHILD_READ', 'MEMBERSHIP_READ'] } as unknown as User);
    await harness.navigateByUrl('/children/01a2c40f-0000-7000-8000-000000000009');
    const child = { id: '01a2c40f-0000-7000-8000-000000000009', firstName: 'Yara', lastName: 'Hisham', grade: 'PREP_3', schoolType: null, school: null, createdAt: null, updatedAt: null };
    await reply('/api/children/01a2c40f-0000-7000-8000-000000000009', { ...child, user: { id: '01a2c40f-0000-7000-8000-000000000002', fullName: '', email: null, phone: null, relation: null, status: 'ACTIVE' } });
    await reply('/api/children/01a2c40f-0000-7000-8000-000000000009/attendance', history);
    check('/users/01a2c40f-0000-7000-8000-000000000007');

    TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['CENTER'], permissions: ['MY_CENTER_READ', 'MY_STUDENTS_READ'] } as unknown as User);
    await harness.navigateByUrl('/my-students/CHILD/01a2c40f-0000-7000-8000-000000000009');
    await reply('/api/me/center/students/CHILD/01a2c40f-0000-7000-8000-000000000009', { kind: 'CHILD', id: child.id, fullName: 'Yara Hisham', grade: 'PREP_3', managedBy: '', schoolType: null, school: null, relation: null, teachers: [], ownStudent: false });
    await reply('/api/me/center/students/CHILD/01a2c40f-0000-7000-8000-000000000009/attendance', { presentCount: 0, lateCount: 0, absentCount: 0, quizAverage: null, sessions: { items: [], page: 0, size: 10, totalItems: 0, totalPages: 0 } });
    expect(card().textContent).toContain('No sessions yet.');
  });

  describe('parents', () => {
    const hoda = {
      id: '01a2c40f-0000-7000-8000-000000000002', fullName: 'Hoda Hisham' as string | null, relation: 'MOTHER', phone: '+201001110002' as string | null, email: null, status: 'ACTIVE' as string | null, invited: false as boolean | null,
      children: [{ id: '01a2c40f-0000-7000-8000-000000000009', fullName: 'Yara Hisham', grade: 'PREP_3' }, { id: '01a2c40f-0000-7000-8000-000000000010', fullName: 'Ziad Hisham', grade: 'PREP_2' }],
    };
    const pageOf = (items: object[]) => ({ items, page: 0, size: 20, totalItems: items.length, totalPages: 1 });
    const links = (root: Element) => [...root.querySelectorAll('tbody a')].map((it) => it.getAttribute('href'));
    const signInAs = (role: string, ...permissions: Permission[]) =>
      TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: [role], permissions } as unknown as User);

    it('lists all of them with their children for an admin', async () => {
      signInAs('ADMIN', 'USER_READ', 'CHILD_READ');
      await harness.navigateByUrl('/parents?q=hoda');
      expect(server.match((it) => it.url === '/api/parents').map((it) => (it.flush(ok(pageOf([hoda, { ...hoda, id: '3', fullName: null, invited: true, children: [] }, { ...hoda, id: '4', fullName: null, children: [] }]))), it.request.params.toString()))).toEqual(['size=10&search=hoda']);
      await settle();
      harness.detectChanges();
      expect(links(harness.routeNativeElement!)).toEqual([`/users/${hoda.id}`, 'tel:+201001110002', `/children/${hoda.children[0].id}`, `/children/${hoda.children[1].id}`, '/users/3', 'tel:+201001110002', '/users/4', 'tel:+201001110002']);
      // One who signed up in the old app without a name is not waiting for anything.
      expect([...harness.routeNativeElement!.querySelectorAll('tbody tr')].slice(1).map((it) => it.textContent!.match(/Not signed up yet|No name yet/)![0])).toEqual(['Not signed up yet', 'No name yet']);
      expect(text()).toContain('+201001110002');
      expect(text()).toContain('Not signed up yet');
      expect(text()).toContain('Invited');
    });

    it('shows a teacher those of their students, with the phone number to call', async () => {
      signInAs('TEACHER', 'MY_STUDENTS_READ');
      await harness.navigateByUrl('/my-parents');
      const own = { ...hoda, status: null, invited: null };
      await reply('/api/me/parents', pageOf([own, { ...own, id: '3', fullName: null, relation: null, phone: null }]));
      expect(text()).toContain('Hoda Hisham');
      expect(text()).toContain('Yara Hisham');
      expect(text()).toContain('No name yet');
      expect([...harness.routeNativeElement!.querySelectorAll('th')].map((it) => it.textContent)).toEqual(['Parent', 'Phone number', 'Children']);
      expect(links(harness.routeNativeElement!)).toEqual(['tel:+201001110002']);

      signInAs('CENTER', 'MY_STUDENTS_READ');
      harness.detectChanges();
      expect(links(harness.routeNativeElement!)[0]).toBe(`/my-students/CHILD/${hoda.children[0].id}`);
      expect(text()).not.toContain('+201001110002');
    });

    it('shows an admin those of a teacher, and searches them', async () => {
      await openTeacher('USER_READ', 'MEMBERSHIP_READ', 'CHILD_READ');
      await reply(`/api/users/${teacher.id}/parents`, pageOf([hoda]));
      const card = harness.routeNativeElement!.querySelector('app-parents-card')!;
      expect(card.querySelector('h2')!.textContent).toContain('· 1');
      expect(links(card)[0]).toBe(`/users/${hoda.id}`);
      const search = card.querySelector<HTMLInputElement>('input[type=search]')!;
      search.value = ' nobody ';
      search.dispatchEvent(new Event('input'));
      await new Promise((resolve) => setTimeout(resolve, 350));
      harness.detectChanges();
      const request = server.expectOne((it) => it.url === `/api/users/${teacher.id}/parents`);
      expect(request.request.params.get('search')).toBe('nobody');
      request.flush(ok(pageOf([])));
      await settle();
      harness.detectChanges();
      expect(card.textContent).toContain('Nothing matches');
    });

    it('does not ask for those of a teacher without permission', async () => {
      await openTeacher('USER_READ', 'MEMBERSHIP_READ');
      expect(harness.routeNativeElement!.querySelector('app-parents-card')).toBeNull();
    });

    it('shows the parent on the page of a child', async () => {
      signInAs('ADMIN', 'USER_READ', 'CHILD_READ');
      await harness.navigateByUrl(`/children/${hoda.children[0].id}`);
      const { children: _, ...user } = hoda;
      await reply(`/api/children/${hoda.children[0].id}`, { id: hoda.children[0].id, firstName: 'Yara', lastName: 'Hisham', grade: 'PREP_3', schoolType: null, school: null, createdAt: null, updatedAt: null, user });
      const section = [...harness.routeNativeElement!.querySelectorAll('section')].find((it) => it.querySelector('h2')!.textContent === 'Parent')!;
      expect(section.textContent).toContain('Hoda Hisham');
      expect(section.textContent).toContain('+201001110002');
      expect(section.querySelector('a')!.getAttribute('href')).toBe(`/users/${hoda.id}`);
    });

    it('has them in the menu of admins, teachers and centers', async () => {
      await harness.navigateByUrl('/shell');
      const menu = () => [...harness.routeNativeElement!.querySelectorAll('nav a')].map((it) => it.getAttribute('href'));
      for (const [role, permission, link] of [['ADMIN', 'CHILD_READ', '/parents'], ['TEACHER', 'MY_STUDENTS_READ', '/my-parents'], ['CENTER', 'MY_STUDENTS_READ', '/my-parents']] as const) {
        signInAs(role, permission);
        harness.detectChanges();
        expect(menu().filter((it) => it?.includes('parents'))).toEqual([link]);
      }
    });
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
    id: `01a2c40f-0000-7000-8000-00000000002${id}`, type, active: true, ready: true,
    fields: [{ name: 'accountSid', secret: false, required: true }, { name: 'authToken', secret: true, required: true }],
    settings: { accountSid: 'AC1' }, lastSentAt: null, lastFailedAt: null, lastError: null,
  });
  const codeSettings = {
    fixedCode: false,
    channels: [
      { channel: 'WHATSAPP', active: true, usesServerSettings: false, providers: [] },
      { channel: 'SMS', active: true, usesServerSettings: false, providers: [otpProvider('0', 'TWILIO'), otpProvider('1', 'SMS_MISR')] },
    ],
  };

  async function openOtp(...permissions: Permission[]): Promise<void> {
    TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['ADMIN'], permissions } as unknown as User);
    // jsdom has no dialogs.
    HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
    HTMLDialogElement.prototype.close ??= function () { this.open = false; };
    await harness.navigateByUrl('/settings/otp');
    await reply('/api/code-providers', codeSettings);
  }

  describe('app versions and general settings', () => {
    const android = { id: '01a2c40f-0000-7000-8000-000000000021', app: 'USER', platform: 'ANDROID', minimumVersion: '1.2.0', latestVersion: '1.10.0', storeUrl: 'https://example.com/app' };
    const maintenance = { id: '01a2c40f-0000-7000-8000-000000000022', name: 'maintenance', enabled: false, value: null, description: 'Closes the apps', forApps: true };
    const list = (items: object[]) => ({ items, page: 0, size: 100, totalItems: items.length, totalPages: 1 });
    const page = () => harness.routeNativeElement!;
    const press = (root: Element, name: string) => {
      [...root.querySelectorAll('button')].find((it) => it.textContent!.trim() === name)!.click();
      harness.detectChanges();
    };
    const type = (id: string, value: string) => {
      const input = page().querySelector<HTMLInputElement>('#' + id)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const load = async (versions: object[] = [android], settings: object[] = [maintenance]) => {
      await settle();
      harness.detectChanges();
      await reply('/api/app-versions', list(versions));
      await reply('/api/app-settings', list(settings));
    };
    const open = async (...permissions: Permission[]) => {
      TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['ADMIN'], permissions } as unknown as User);
      await harness.navigateByUrl('/settings/apps');
      await load();
    };

    it('adds, changes and deletes a version', async () => {
      await open('APP_CONFIG_READ', 'APP_CONFIG_UPDATE');
      const card = page().querySelector('#versions')!;
      expect(card.textContent).toMatch(/Parent app\s*Android\s*1\.2\.0\s*1\.10\.0/);
      press(card, 'Add version');
      await settle();
      // Parents on Android have one already.
      expect([...page().querySelectorAll('#version-app option')].map((it) => it.textContent)).toEqual(['Parent app · iPhone', 'Teacher app · Android', 'Teacher app · iPhone']);
      const select = page().querySelector<HTMLSelectElement>('#version-app')!;
      select.value = 'TEACHER IOS';
      select.dispatchEvent(new Event('change'));
      type('version-minimumVersion', 'x');
      type('version-latestVersion', '2.0');
      const save = () => page().querySelectorAll('form')[0].dispatchEvent(new Event('submit'));
      save();
      const refused = server.expectOne({ method: 'POST', url: '/api/app-versions' });
      expect(refused.request.body).toEqual({ app: 'TEACHER', platform: 'IOS', minimumVersion: 'x', latestVersion: '2.0', storeUrl: '' });
      refused.flush({ success: false, code: 'VALIDATION_FAILED', message: 'Check the fields', data: null, errors: { minimumVersion: 'Like 1.4.0' } }, { status: 400, statusText: 'Bad Request' });
      await settle();
      harness.detectChanges();
      expect(page().querySelector('.invalid-feedback')!.textContent).toBe('Like 1.4.0');
      type('version-minimumVersion', '1.0');
      save();
      server.expectOne({ method: 'POST', url: '/api/app-versions' }).flush(ok(android));
      await load();

      press(card, 'Edit');
      type('version-storeUrl', '');
      save();
      const changed = server.expectOne({ method: 'PATCH', url: `/api/app-versions/${android.id}` });
      expect(changed.request.body).toEqual({ minimumVersion: '1.2.0', latestVersion: '1.10.0', storeUrl: '' });
      changed.flush(ok(android));
      await load();

      press(card, 'Delete');
      press(page().querySelectorAll('dialog')[2], 'Delete');
      server.expectOne({ method: 'DELETE', url: `/api/app-versions/${android.id}` }).flush(ok(null));
      await load([], [maintenance]);
      expect(card.textContent).toContain('No versions yet');
    });

    it('adds, switches and deletes a setting', async () => {
      await open('APP_CONFIG_READ', 'APP_CONFIG_UPDATE');
      const card = page().querySelector('#general')!;
      press(card, 'Add setting');
      type('setting-name', ' supportPhone ');
      type('setting-value', '0100');
      page().querySelector<HTMLInputElement>('#setting-forApps')!.click();
      page().querySelectorAll('form')[1].dispatchEvent(new Event('submit'));
      const added = server.expectOne({ method: 'POST', url: '/api/app-settings' });
      expect(added.request.body).toEqual({ name: 'supportPhone', enabled: true, value: '0100', description: '', forApps: true });
      added.flush(ok(maintenance));
      await load();
      card.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
      const switched = server.expectOne({ method: 'PATCH', url: `/api/app-settings/${maintenance.id}` });
      expect(switched.request.body).toEqual({ enabled: true });
      switched.flush(ok(maintenance));
      await load();
      press(card, 'Delete');
      press(page().querySelectorAll('dialog')[2], 'Delete');
      server.expectOne({ method: 'DELETE', url: `/api/app-settings/${maintenance.id}` }).flush(ok(null));
      await load([android], []);
      expect(card.textContent).toContain('No settings yet');
    });

    it('only shows them to an admin who may not change them', async () => {
      await open('APP_CONFIG_READ');
      expect(page().querySelectorAll('section button')).toHaveLength(0);
      expect(page().querySelector<HTMLInputElement>('#general input')!.disabled).toBe(true);
    });
  });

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
    expect(text()).not.toContain('Add provider');
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('button[aria-label="Move up: SMS Misr"]')!.click();
    expect(server.expectOne('/api/code-providers/channels/SMS/providers').request.body).toEqual({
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

  function signInAs(...permissions: Permission[]): void {
    TestBed.inject(Auth).user.set({ id: '01a2c40f-0000-7000-8000-000000000001', roles: ['ADMIN'], permissions } as unknown as User);
    // jsdom has no dialogs.
    HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
    HTMLDialogElement.prototype.close ??= function () { this.open = false; };
  }

  it('asks before the limits of the plans count, and only then turns them on', async () => {
    const plans = [
      { code: 'FREE', maxStudents: 20, monthlyPrice: 0, seasonPrice: 0 }, { code: 'START', maxStudents: 60, monthlyPrice: 149, seasonPrice: 1190 },
      { code: 'MAX', maxStudents: null, monthlyPrice: 799, seasonPrice: 6390 },
    ];
    signInAs('PLAN_READ', 'PLAN_UPDATE');
    await harness.navigateByUrl('/settings/plans');
    await reply('/api/plans', { limitsOn: false, plans });
    expect(text()).toContain('No limit');
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLInputElement>('#limits')!.click();
    harness.detectChanges();
    server.expectNone('/api/plans/limits');
    expect(page.querySelector<HTMLInputElement>('#limits')!.checked).toBe(false);
    page.querySelectorAll('dialog')[1].querySelector<HTMLButtonElement>('.btn-primary')!.click();
    const request = server.expectOne('/api/plans/limits');
    expect(request.request.body).toEqual({ active: true });
    request.flush(ok({ limitsOn: true, plans }));
    await settle();
    harness.detectChanges();
    expect(page.querySelector<HTMLInputElement>('#limits')!.checked).toBe(true);

    page.querySelectorAll<HTMLButtonElement>('tbody button')[1].click();
    harness.detectChanges();
    page.querySelector<HTMLFormElement>('dialog form')!.dispatchEvent(new Event('submit'));
    const change = server.expectOne('/api/plans/START');
    expect(change.request.body).toEqual({ maxStudents: 60, monthlyPrice: 149, seasonPrice: 1190 });
    change.flush(ok({ limitsOn: true, plans }));
  });

  it('sets up a payment gateway without showing its secrets', async () => {
    const gateway = {
      id: '01a2c40f-0000-7000-8000-000000000031', type: 'PAYMOB', active: false, ready: true, testMode: true, methods: ['CARD'],
      fields: [{ name: 'publicKey', secret: false, required: true }, { name: 'secretKey', secret: true, required: true }],
      settings: { publicKey: 'egy_pk_test_1' }, lastUsedAt: null, lastFailedAt: null, lastError: null,
    };
    signInAs('PAYMENT_GATEWAY_READ', 'PAYMENT_GATEWAY_UPDATE');
    await harness.navigateByUrl('/settings/payments');
    await reply('/api/payment-gateways', { canReceive: false, gateways: [gateway] });
    for (const shown of ['Paymob', 'Test', 'The server does not know its own address yet']) expect(text()).toContain(shown);
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLButtonElement>('tbody button')!.click();
    harness.detectChanges();
    await settle();
    harness.detectChanges();
    const secret = page.querySelector<HTMLInputElement>('#gateway-secretKey')!;
    expect([secret.type, secret.value]).toEqual(['password', '']);
    page.querySelector<HTMLFormElement>('dialog form')!.dispatchEvent(new Event('submit'));
    const saved = server.expectOne(`/api/payment-gateways/${gateway.id}`);
    expect(saved.request.body).toEqual({ settings: { publicKey: 'egy_pk_test_1', secretKey: '' } });
    saved.flush(ok(gateway));
  });

  it('shows the plan of a teacher, and lets only those who may give one', async () => {
    const plan = { code: 'START', maxStudents: 60, monthlyPrice: 149, seasonPrice: 1190 };
    const current = { limitsOn: true, plan, period: 'SEASON', startDate: '2026-12-01', endDate: '2027-06-30', studentCount: 50, studentsLeft: 10, mustChooseGroups: false,
      ended: { plan: 'PLUS', endDate: '2027-06-20', renewUntil: '2027-06-27' },
      groups: [{ id: '1', name: 'Prep 3 A', studentCount: 5, status: 'OPEN', paidUntil: null }, { id: '2', name: 'Prep 3 B', studentCount: 5, status: 'FINISHING', paidUntil: '2027-06-15' }, { id: '3', name: 'Prep 1', studentCount: 5, status: 'READ_ONLY', paidUntil: null }] };
    const url = '/api/users/01a2c40f-0000-7000-8000-000000000007/plan';
    const show = async (...permissions: Permission[]) => {
      await openTeacher('USER_READ', 'PLAN_READ', ...permissions);
      server.expectOne(url).flush(ok({ current, history: [] }));
      await settle();
      harness.detectChanges();
      const card = harness.routeNativeElement!.querySelector('app-plan-card')!;
      expect(card.textContent).toContain('50 of 60');
      expect(card.textContent).toContain('until 30 Jun 2027');
      for (const shown of ['Plus: ended on 20 Jun 2027', 'renew until 27 Jun 2027', 'paid sessions: Prep 3 B (until 15 Jun 2027)', 'only be read: Prep 1']) expect(card.textContent!.replace(/\s+/g, ' ')).toContain(shown);
      return [...card.querySelectorAll('section button')].map((it) => it.textContent!.trim());
    };
    expect(await show()).toEqual([]);
    await harness.navigateByUrl('/shell');
    server.match(() => true);
    expect(await show('PLAN_UPDATE')).toEqual(['End the plan', 'Give a plan']);
  });

  const booking = {
    id: 'b1', status: 'CONFIRMED', teacher: { id: 't1', fullName: 'Hala Mostafa' }, parent: { id: 'p1', fullName: 'Nadia Kamel' }, student: { id: 'c1', kind: 'CHILD', fullName: 'Ziad Hassan', grade: 'PREP_3' },
    group: { id: 'g1', name: 'Prep 3 A' }, place: 'CENTER', slots: [], length: 'TERM', sessions: 32, price: 150, total: 4800, note: null, createdAt: '2026-12-01T10:00:00Z', answerBy: '2026-12-02T10:00:00Z',
    declineReason: null, message: null, firstDate: '2026-12-05', lastDate: '2027-03-23', paid: 1200, notPaid: 3450, late: true, payWith: 'ONLINE', payBy: null, seasonId: 's9',
  };
  const payment = {
    id: 'y1', bookingId: 'b1', teacher: booking.teacher, parent: booking.parent, student: booking.student, group: booking.group, number: 2, sessions: 8, missed: 1, price: 150, amount: 1050,
    firstDate: '2027-01-02', lastDate: '2027-01-26', dueDate: '2027-01-01', seatKeptUntil: '2999-01-01', status: 'PAID', method: 'CASH', paidAt: '2027-01-01T10:00:00Z', markedBy: booking.teacher, online: null,
  };
  const refund = { id: 'r1', bookingId: 'b1', teacher: booking.teacher, parent: booking.parent, student: booking.student, sessions: 3, amount: 450, status: 'NOT_RECEIVED', method: 'CASH', createdAt: '2027-01-05T10:00:00Z', refundedAt: '2027-01-06T10:00:00Z' };
  const page = (...items: object[]) => ({ items, page: 0, size: 10, totalItems: items.length, totalPages: 1 });
  const money = { received: 1200, notPaid: 0, upcoming: 3450, toRefund: 450, refunded: 0 };
  const flush = async (path: string, data: unknown) => {
    const request = server.expectOne((it) => it.url === path);
    request.flush(ok(data));
    await settle();
    harness.detectChanges();
    return request.request.params;
  };
  const shownText = () => harness.routeNativeElement!.textContent!.replace(/\s+/g, ' ');

  it('lists the bookings of all parents, and shows one with its payments and refunds', async () => {
    signInAs('BOOKING_READ');
    await harness.navigateByUrl('/bookings?status=CONFIRMED&teacher=t1');
    await flush('/api/users/t1', { fullName: 'Hala Mostafa' });
    const params = await flush('/api/bookings', page(booking));
    expect([params.get('status'), params.get('teacherId'), params.has('userId')]).toEqual(['CONFIRMED', 't1', false]);
    for (const shown of ['Only of the teacher Hala Mostafa', 'Ziad Hassan', 'Nadia Kamel', '4,800 EGP', '32 × 150', '1,200 EGP', 'Confirmed', 'Late']) expect(shownText()).toContain(shown);
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('tbody button')!.click();
    harness.detectChanges();
    await flush('/api/bookings/b1', { booking, payments: [payment], refunds: [refund], unusedSessions: 2 });
    for (const shown of ['8 − 1 missed before', '1,050 EGP', 'marked by Hala Mostafa', '450 EGP', 'Not received', 'cannot be used any more: 2']) expect(shownText()).toContain(shown);
  });

  it('shows a teacher only their own bookings, to read', async () => {
    TestBed.inject(Auth).user.set({ id: 't1', roles: ['TEACHER'], permissions: ['MY_EARNINGS_READ'] } as unknown as User);
    await harness.navigateByUrl('/teaching/bookings?status=CONFIRMED');
    expect((await flush('/api/me/teacher/bookings', page(booking))).get('status')).toBe('CONFIRMED');
    for (const shown of ['Ziad Hassan', 'Nadia Kamel', '4,800 EGP', 'Confirmed']) expect(shownText()).toContain(shown);
    expect(shownText()).not.toContain('Hala Mostafa');
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('tbody button')!.click();
    harness.detectChanges();
    await flush('/api/me/teacher/bookings/b1', { booking, payments: [payment], refunds: [refund], unusedSessions: 2 });
    expect(shownText()).toContain('1,050 EGP');
    expect(harness.routeNativeElement!.querySelector('a')).toBeNull();
  });

  describe('answering bookings', () => {
    const due = { ...payment, status: 'LATE', paidAt: null, markedBy: null };
    const waiting = { ...booking, status: 'WAITING', firstDate: null, lastDate: null };
    const url = '/api/me/teacher/bookings';
    const box = () => harness.routeNativeElement!.querySelector('app-booking-dialog')!;
    const names = () => [...box().querySelectorAll('button')].map((it) => it.textContent!.trim());
    const press = async (name: string) => {
      [...box().querySelectorAll('button')].find((it) => it.textContent!.trim() === name)!.click();
      harness.detectChanges();
      await settle();
      harness.detectChanges();
    };
    const open = async (shown: object, payments: object[] = [], ...permissions: Permission[]) => {
      TestBed.inject(Auth).user.set({ id: 't1', roles: ['TEACHER'], permissions: ['MY_EARNINGS_READ', ...permissions] } as unknown as User);
      await harness.navigateByUrl('/teaching/bookings');
      await flush(url, page(shown));
      harness.routeNativeElement!.querySelector<HTMLButtonElement>('tbody button')!.click();
      harness.detectChanges();
      await flush(`${url}/b1`, { booking: shown, payments, refunds: [], unusedSessions: 0 });
    };
    /** Answers the change, and expects that the list loads again. */
    const answer = async (method: string, path: string, body: unknown, result: object) => {
      const sent = server.expectOne({ method, url: `/api/me/teacher/${path}` });
      expect(sent.request.body).toEqual(body);
      sent.flush(ok(result));
      await settle();
      harness.detectChanges();
      await settle();
      await flush(url, page(booking));
    };

    it('accepts one for a group after asking', async () => {
      await open(waiting, [], 'MY_EARNINGS_UPDATE');
      expect(names()).toEqual(['Close', 'Decline', 'Offer another group', 'Accept']);
      await press('Accept');
      expect(box().textContent).toContain('The student joins the group');
      server.expectNone({ method: 'POST' });
      await press('Accept');
      await answer('POST', 'bookings/b1/accept', { groupId: null }, { booking: { ...booking, status: 'ACCEPTED' }, payments: [due], refunds: [], unusedSessions: 0 });
      expect(box().textContent).toContain('Accepted, not paid');
      expect(names()).toEqual(['Mark as paid in cash', 'Give 7 more days', 'Close']);
    });

    it('accepts free times only with a group that has exactly these', async () => {
      const slot = (id: string) => ({ id, weekday: 'SUNDAY', onlyOn: null, startTime: '17:00', minutes: 90 });
      const group = (id: string, place: string, ...slots: string[]) => ({ group: { id, name: 'Group ' + id, place, slots: slots.map(slot), studentCount: 1, seats: 8 } });
      const asked = { ...waiting, group: null, slots: [slot('s1'), slot('s2')] };
      await open(asked, [], 'MY_EARNINGS_UPDATE');
      await press('Accept');
      const params = await flush('/api/me/teacher/groups', page(group('1', 'CENTER', 's1'), group('2', 'STUDENT_HOME', 's1', 's2'), group('3', 'CENTER', 's2', 's1')));
      expect([params.get('grade'), params.get('status')]).toEqual(['PREP_3', 'OPEN']);
      expect([...box().querySelectorAll('#booking-group option')].map((it) => it.textContent)).toEqual(['Group 3 (1 of 8)']);
      await press('Accept');
      const sent = server.expectOne({ method: 'POST', url: `${url}/b1/accept` });
      expect(sent.request.body).toEqual({ groupId: '3' });
      sent.flush({ success: false, code: 'GROUP_FULL', message: 'The group is full', data: null, errors: {} }, { status: 409, statusText: 'Conflict' });
      await settle();
      harness.detectChanges();
      expect(box().querySelector('[role=alert]')!.textContent).toBe('The group is full');
      // It loads again, and can still be answered.
      await flush(url, page(asked));
      await flush(`${url}/b1`, { booking: { ...asked }, payments: [], refunds: [], unusedSessions: 0 });
      expect(box().querySelector('[role=alert]')!.textContent).toBe('The group is full');
      await settle();
      await flush('/api/me/teacher/groups', page(group('1', 'CENTER', 's1')));
      expect(box().textContent).toContain('First make a group');
      expect([...box().querySelectorAll<HTMLButtonElement>('.dialog-footer button')].at(-1)!.disabled).toBe(true);
    });

    it('shows what became of one that was closed meanwhile', async () => {
      await open(waiting, [], 'MY_EARNINGS_UPDATE');
      await press('Accept');
      await press('Accept');
      server.expectOne({ method: 'POST', url: `${url}/b1/accept` }).flush({ success: false, code: 'BOOKING_NOT_WAITING', message: 'Already closed', data: null, errors: {} }, { status: 409, statusText: 'Conflict' });
      await settle();
      harness.detectChanges();
      const cancelled = { ...waiting, status: 'CANCELLED' };
      await flush(url, page(cancelled));
      await flush(`${url}/b1`, { booking: cancelled, payments: [], refunds: [], unusedSessions: 0 });
      expect(box().textContent).toContain('Cancelled');
      expect(box().querySelector('[role=alert]')!.textContent).toBe('Already closed');
      expect(names()).toEqual(['Close']);
    });

    it('declines one with a reason and a message', async () => {
      await open(waiting, [], 'MY_EARNINGS_UPDATE');
      await press('Decline');
      const reason = box().querySelector<HTMLSelectElement>('#decline-reason')!;
      reason.value = 'TOO_FAR';
      reason.dispatchEvent(new Event('change'));
      const message = box().querySelector<HTMLTextAreaElement>('#decline-message')!;
      message.value = 'Sorry';
      message.dispatchEvent(new Event('input'));
      await press('Decline');
      await answer('POST', 'bookings/b1/decline', { reason: 'TOO_FAR', message: 'Sorry' }, { booking: { ...waiting, status: 'DECLINED', declineReason: 'TOO_FAR' }, payments: [], refunds: [], unusedSessions: 0 });
      expect(names()).toEqual(['Close']);
    });

    it('marks cash as paid and undoes it, but not what came online', async () => {
      const online = { ...payment, id: 'y2', method: 'ONLINE' };
      await open(booking, [due, online, { ...payment, id: 'y3', status: 'NO_CHARGE' }], 'MY_EARNINGS_UPDATE');
      expect(names()).toEqual(['Mark as paid in cash', 'Give 7 more days', 'Close']);
      await press('Mark as paid in cash');
      await answer('POST', 'payments/y1/paid', null, { booking, payments: [payment, online], refunds: [], unusedSessions: 0 });
      expect(names()).toEqual(['Undo', 'Close']);
      await press('Undo');
      await answer('DELETE', 'payments/y1/paid', null, { booking: { ...booking, status: 'ENDED' }, payments: [payment], refunds: [], unusedSessions: 0 });
      // After the student has left, the refund counts on it.
      expect(names()).toEqual(['Close']);
    });

    it('offers another group of the same season with room', async () => {
      const group = (id: string, studentCount: number) => ({ group: { id, name: 'Group ' + id, place: 'CENTER', slots: [{ id: 's' + id, day: 'SUNDAY', date: null, startTime: '17:00', minutes: 90 }], studentCount, seats: 8 } });
      await open(waiting, [], 'MY_EARNINGS_UPDATE');
      await press('Offer another group');
      const params = await flush('/api/me/teacher/groups', page(group('g1', 1), group('full', 8), group('g2', 1), group('g3', 2)));
      expect([params.get('seasonId'), params.get('grade')]).toEqual(['s9', 'PREP_3']);
      // Not the one that the parent asked for.
      const select = box().querySelector<HTMLSelectElement>('#offered-group')!;
      expect([...select.options].map((it) => it.textContent)).toEqual(['Group g2 (1 of 8)', 'Group g3 (2 of 8)']);
      expect(box().textContent).toContain('Sunday 5:00 pm');
      select.value = 'g3';
      select.dispatchEvent(new Event('change'));
      await press('Offer another group');
      await answer('POST', 'bookings/b1/offer', { groupId: 'g3' }, { booking: { ...waiting, status: 'OFFERED' }, payments: [], refunds: [], unusedSessions: 0 });
      expect(box().textContent).toContain('Waiting for the parent');
      expect(names()).toEqual(['Close']);
    });

    it('gives more time for a late payment, and frees the seat only after it', async () => {
      await open(booking, [{ ...due, seatKeptUntil: '2020-01-08' }], 'MY_EARNINGS_UPDATE');
      expect(box().textContent).toContain('seat kept until 8 Jan 2020');
      expect(names()).toEqual(['Mark as paid in cash', 'Give 7 more days', 'Free the seat', 'Close']);
      await press('Free the seat');
      server.expectNone({ method: 'POST' });
      expect(box().textContent).toContain('The student leaves the group');
      await press('Cancel');
      await press('Give 7 more days');
      await answer('POST', 'payments/y1/more-time', null, { booking, payments: [due], refunds: [], unusedSessions: 0 });
      expect(names()).toEqual(['Mark as paid in cash', 'Give 7 more days', 'Close']);
    });

    it('frees the seat of a late payment after asking, and marks what is paid back', async () => {
      await open(booking, [{ ...due, seatKeptUntil: '2020-01-08' }], 'MY_EARNINGS_UPDATE');
      await press('Free the seat');
      box().querySelector<HTMLButtonElement>('.dialog-footer .btn-danger')!.click();
      const ended = { ...booking, status: 'ENDED' };
      await answer('POST', 'payments/y1/free-seat', null, { booking: ended, payments: [due], refunds: [refund, { ...refund, id: 'r2', status: 'REFUNDED' }], unusedSessions: 0 });
      // The money is still to be paid, but there is no seat any more.
      expect(names()).toEqual(['Mark as paid in cash', 'Mark as paid back', 'Close']);

      await press('Mark as paid back');
      const method = box().querySelector<HTMLSelectElement>('#refund-method')!;
      method.value = 'TRANSFER';
      method.dispatchEvent(new Event('change'));
      box().querySelector<HTMLButtonElement>('.dialog-footer .btn-primary')!.click();
      const sent = server.expectOne({ method: 'POST', url: '/api/me/teacher/refunds/r1/refunded' });
      expect(sent.request.body).toEqual({ method: 'TRANSFER' });
      sent.flush(ok(refund));
      await flush(`${url}/b1`, { booking: ended, payments: [], refunds: [{ ...refund, status: 'REFUNDED', method: 'TRANSFER' }], unusedSessions: 0 });
      await flush(url, page(ended));
      expect(box().textContent).toContain('Transfer');
      expect(names()).toEqual(['Close']);
    });

    it('offers none of it without permission', async () => {
      await open({ ...waiting, parent: { id: 'p1', fullName: '' } }, [due, { ...due, id: 'y9', seatKeptUntil: '2020-01-08' }]);
      expect(names()).toEqual(['Close']);
      // In the list and in the booking.
      expect(shownText().match(/No name yet/g)).toHaveLength(2);
    });
  });

  it('lists all payments, and refunds in the other tab', async () => {
    signInAs('BOOKING_READ');
    await harness.navigateByUrl('/payments?from=2027-01-01&status=PAID');
    await flush('/api/payments/totals', money);
    const params = await flush('/api/payments', page(payment));
    expect([params.get('from'), params.get('status')]).toEqual(['2027-01-01', 'PAID']);
    for (const shown of ['Received', '3,450 EGP', '1,050 EGP', 'Sessions: 7', 'due 1 Jan 2027'.replace('due', 'Due'), 'marked by Hala Mostafa']) expect(shownText()).toContain(shown);
    harness.routeNativeElement!.querySelectorAll<HTMLButtonElement>('.status-tabs button')[1].click();
    await settle();
    harness.detectChanges();
    expect((await flush('/api/refunds', page(refund))).has('status')).toBe(false);
    expect(shownText()).toContain('450 EGP');
  });

  it('lists the plans of all teachers, and only those who may change them can manage one', async () => {
    const row = { teacher: booking.teacher, plan: 'FREE', state: 'ENDED', period: null, startDate: null, endDate: null, price: null, ended: { plan: 'PLUS', period: 'MONTH', endDate: '2026-12-28', renewUntil: '2027-01-04' }, expired: null, studentCount: 40, maxStudents: 10 };
    const earlier = { ...row, state: 'EXPIRED', ended: null, expired: { plan: 'MAX', period: 'SEASON', endDate: '2026-11-01' } };
    signInAs('PLAN_READ', 'PLAN_UPDATE');
    await harness.navigateByUrl('/subscriptions?state=ENDED');
    expect((await flush('/api/subscriptions', page(row, earlier))).get('state')).toBe('ENDED');
    for (const shown of ['Plus', 'ended on 28 Dec 2026', 'renew until 4 Jan 2027', '40 of 10', 'Expired within 7 days', 'Max', 'ended on 1 Nov 2026', 'Expired earlier']) expect(shownText()).toContain(shown);
    const manage = harness.routeNativeElement!.querySelector<HTMLButtonElement>('tbody button')!;
    expect(manage.textContent).toContain('Manage');
    manage.click();
    harness.detectChanges();
    server.expectOne('/api/users/t1/plan');
  });

  it('shows online money that must go back, and marks it', async () => {
    const row = { payment: { id: 'o1', paymentId: 'y1', bookingId: 'b1', way: 'CARD', amount: 1050, status: 'PAID', expiresAt: '2027-01-01T11:00:00Z', paidAt: '2027-01-01T10:00:00Z', cardEnding: '2346', receiptNumber: '9912', needsReview: true }, teacher: booking.teacher, parent: booking.parent, student: booking.student, gateway: 'PAYMOB' };
    signInAs('BOOKING_READ', 'BOOKING_UPDATE');
    await harness.navigateByUrl('/online-payments?needsReview=true');
    expect((await flush('/api/online-payments', page(row))).get('needsReview')).toBe('true');
    for (const shown of ['Ziad Hassan', '1,050 EGP', 'Bank card 2346', '9912', 'Must go back']) expect(shownText()).toContain(shown);
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('td .btn-outline-secondary')!.click();
    server.expectOne((it) => it.method === 'PUT' && it.url === '/api/online-payments/o1/reviewed').flush(ok(null));
    await settle();
    server.expectOne((it) => it.url === '/api/online-payments');
  });

  it('approves the payout account of a teacher with a merchant number', async () => {
    const row = { teacher: booking.teacher, account: { kind: 'WALLET', ending: '5678', holderName: 'Hala Mostafa Ali', status: 'CHECKING', rejectReason: null, sentAt: '2027-01-01T10:00:00Z', checkedAt: null }, merchantId: null };
    signInAs('PAYOUT_ACCOUNT_READ');
    await harness.navigateByUrl('/payout-accounts?status=CHECKING');
    expect((await flush('/api/payout-accounts', page(row))).get('status')).toBe('CHECKING');
    expect(shownText()).toContain('Mobile wallet, ends with 5678');
    // Only looking.
    expect(harness.routeNativeElement!.querySelector('tbody button')).toBeNull();
    signInAs('PAYOUT_ACCOUNT_READ', 'PAYOUT_ACCOUNT_UPDATE');
    harness.detectChanges();
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('tbody button')!.click();
    harness.detectChanges();
    await flush('/api/payout-accounts/t1', { ...row, phone: '+201012345678', number: '+201012345678' });
    expect(shownText()).toContain('+201012345678');
    const input = harness.routeNativeElement!.querySelector<HTMLInputElement>('#merchant-id')!;
    input.value = '5501';
    input.dispatchEvent(new Event('input'));
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('dialog .btn-primary')!.click();
    await settle();
    const saved = server.expectOne('/api/payout-accounts/t1/check');
    expect(saved.request.body).toEqual({ approved: true, merchantId: '5501', reason: null });
  });

  it('sets up a store with a key file, and lists the products to make', async () => {
    const store = {
      type: 'APP_STORE', active: false, ready: false, allowsTests: false, fields: [{ name: 'bundleId', secret: false, required: true, isFile: false }, { name: 'privateKey', secret: true, required: true, isFile: true }],
      settings: { bundleId: 'com.elmistr.teacher' }, notificationUrl: 'https://elmistr.test/api/store-notifications/APP_STORE/k', lastUsedAt: null, lastFailedAt: null, lastError: null,
    };
    signInAs('PAYMENT_GATEWAY_READ', 'PAYMENT_GATEWAY_UPDATE');
    await harness.navigateByUrl('/settings/payments');
    await flush('/api/payment-gateways', { canReceive: true, gateways: [] });
    await flush('/api/stores', { stores: [store], products: [{ id: 'plus_season_from_start', plan: 'PLUS', period: 'SEASON', from: 'START', price: 800 }] });
    for (const shown of ['App Store', 'plus_season_from_start', '800 EGP', 'for teachers on Start']) expect(shownText()).toContain(shown);
    const page = harness.routeNativeElement!.querySelector('app-store-settings')!;
    page.querySelector<HTMLButtonElement>('tbody button')!.click();
    await new Promise((done) => setTimeout(done));
    harness.detectChanges();
    expect(page.querySelector<HTMLInputElement>('#store-address')!.value).toContain('/APP_STORE/k');
    const file = page.querySelector<HTMLInputElement>('#store-privateKey')!;
    Object.defineProperty(file, 'files', { value: [new File(['the key'], 'key.p8')] });
    file.dispatchEvent(new Event('change'));
    await new Promise((done) => setTimeout(done, 20));
    page.querySelector<HTMLButtonElement>('dialog .btn-primary')!.click();
    await settle();
    const saved = server.expectOne('/api/stores/APP_STORE');
    expect(saved.request.body).toEqual({ settings: { bundleId: 'com.elmistr.teacher', privateKey: 'the key' } });
  });

  it('lists what teachers bought in the stores, and what needs a decision', async () => {
    const row = {
      id: 's1', teacher: booking.teacher, store: 'GOOGLE_PLAY', plan: 'START', period: 'MONTH', status: 'PAID', renews: true, expiresAt: '2027-02-01T10:00:00Z', isTest: true, needsReview: true,
      payments: [{ id: 'm1', amount: 149, currency: 'EGP', paidAt: '2027-01-01T10:00:00Z', orderId: 'GPA.1', refundedAt: null }, { id: 'm2', amount: null, currency: null, paidAt: '2026-12-01T10:00:00Z', orderId: 'GPA.0', refundedAt: '2026-12-03T10:00:00Z' }],
    };
    signInAs('PLAN_READ', 'PLAN_UPDATE');
    await harness.navigateByUrl('/store-purchases?needsReview=true&store=GOOGLE_PLAY');
    const params = await flush('/api/store-purchases', page(row));
    expect([params.get('needsReview'), params.get('store')]).toEqual(['true', 'GOOGLE_PLAY']);
    for (const shown of ['Hala Mostafa', '149 EGP', 'GPA.1', 'Amount not known', 'Refunded', 'renews on 1 Feb 2027', 'Needs a decision']) expect(shownText()).toContain(shown);
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('tbody .btn-outline-secondary')!.click();
    server.expectOne((it) => it.method === 'PUT' && it.url === '/api/store-purchases/s1/reviewed').flush(ok(null));
    await settle();
    server.expectOne((it) => it.url === '/api/store-purchases');
  });

  it('renews a plan that ended after the cash was received', async () => {
    const plan = { code: 'FREE', maxStudents: 20, monthlyPrice: 0, seasonPrice: 0 };
    const current = { limitsOn: true, plan, period: null, startDate: null, endDate: null, studentCount: 5, studentsLeft: 15, mustChooseGroups: false, ended: null, groups: [] };
    const old = { id: 'h1', plan: 'START', period: 'MONTH', price: 149, startDate: '2026-11-01', endDate: '2026-11-30', stoppedAt: null, givenBy: null, store: 'GOOGLE_PLAY', cash: null };
    const url = '/api/users/01a2c40f-0000-7000-8000-000000000007/plan';
    await openTeacher('USER_READ', 'PLAN_READ', 'PLAN_UPDATE');
    server.expectOne(url).flush(ok({ current, history: [old], renewal: { plan: 'START', period: 'MONTH', price: 149, endedOn: '2026-11-30', endDate: '2027-01-30' } }));
    await settle();
    harness.detectChanges();
    const card = harness.routeNativeElement!.querySelector('app-plan-card')!;
    const dialog = card.querySelector('[aria-labelledby="renew-title"]')!;
    for (const text of ['Renew Start', 'Start: ended on 30 Nov 2026']) expect(card.textContent!.replace(/\s+/g, ' ')).toContain(text);
    expect(dialog.textContent!.replace(/\s+/g, ' ')).toContain('149 EGP, in cash');
    dialog.querySelector<HTMLButtonElement>('.btn-primary')!.click();
    const request = server.expectOne(`${url}/renewal`);
    expect(request.request.method).toBe('POST');
    request.flush(ok({}));
    await settle();
    const renewed = { ...old, id: 'h2', store: null, givenBy: { id: 'a1', fullName: 'Omar Admin' }, cash: { amount: 149, receivedAt: '2026-12-31T10:00:00Z' } };
    server.expectOne(url).flush(ok({ current: { ...current, period: 'MONTH', endDate: '2027-01-30' }, history: [renewed, old], renewal: null }));
    await settle();
    harness.detectChanges();
    const shown = card.textContent!.replace(/\s+/g, ' ');
    for (const text of ['Omar Admin', 'Received in cash: 149 EGP · 31 Dec 2026']) expect(shown).toContain(text);
    expect([...card.querySelectorAll('section button')].map((it) => it.textContent!.trim())).toEqual(['End the plan', 'Give a plan']);
  });

  it('shows teachers on the map, with one marker for those at the same center', async () => {
    const nile = { id: 'c1', name: 'Nile <b>Center</b>' };
    const at = (place: string, lat: number, more: object = {}) => ({ place, center: null, lat, lng: 31.2, maxDistanceKm: null, ...more });
    const person = (id: string, fullName: string, places: object[], more: object = {}) => ({ id, fullName, status: 'ACTIVE', takingNewStudents: true, subjects: ['MATH'], places, ...more });
    const all = [
      person('t1', 'Hala Mostafa', [at('CENTER', 30.03, { center: nile }), at('STUDENT_HOME', 30.04, { maxDistanceKm: 10 })]),
      person('t2', 'Nour Samir', [at('CENTER', 30.03, { center: nile })], { takingNewStudents: false }),
      person('t3', 'Dina Rashad', [], { status: 'SUSPENDED' }),
    ];
    const page = () => harness.routeNativeElement!;
    const names = () => [...page().querySelectorAll('.map-list a')].map((it) => it.textContent!.trim());
    const pins = () => [...page().querySelectorAll<HTMLElement>('.map-pin')];
    // Stands in for Google: it puts what is laid over the map on the page, and nothing else.
    const circles: unknown[] = [];
    class OverlayView {
      static preventMapHitsAndGesturesFrom() {}
      onAdd() {}
      draw() {}
      onRemove() {}
      getPanes = () => ({ overlayMouseTarget: document.querySelector('.google')! });
      getProjection = () => ({ fromLatLngToDivPixel: () => ({ x: 1, y: 2 }) });
      setMap(map: unknown) {
        if (map) { this.onAdd(); this.draw(); } else this.onRemove();
      }
    }
    const maps = {
      OverlayView,
      Map: class { fitBounds() {} setCenter() {} setZoom() {} getZoom = () => 10; },
      LatLng: class {},
      LatLngBounds: class { extend() {} },
      Circle: class { constructor(options: { radius: number }) { circles.push(options.radius); } setMap() {} },
      event: { addListenerOnce() {} },
    };
    const google = TestBed.inject(GoogleMaps);
    const load = vi.spyOn(google, 'load').mockResolvedValue(maps as unknown as Maps);
    await harness.navigateByUrl('/teachers-map?status=ACTIVE&subject=MATH&q=a');
    server.expectOne('/api/teacher-locations/map-settings').flush(ok({ googleMapsKey: 'test-key' }));
    const request = server.expectOne((it) => it.url === '/api/teacher-locations');
    expect(request.request.params.toString()).toBe('search=a&status=ACTIVE&subject=MATH');
    request.flush(ok(all));
    await settle();
    harness.detectChanges();
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(pins()).toHaveLength(2);
    });
    expect(names()).toEqual(['Hala Mostafa', 'Nour Samir', 'Dina Rashad']);
    for (const shown of ['Teachers: 3', 'Not on the map: 1', 'No location yet', 'Not taking new students', 'Up to 10 km']) expect(text()!.replace(/\s+/g, ' ').toLowerCase()).toContain(shown.toLowerCase());
    expect(pins().map((it) => [it.title, it.textContent])).toEqual([['Nile <b>Center</b> (Teachers: 2)', '2'], ['Hala Mostafa (Teachers: 1)', '']]);

    pins()[0].click();
    harness.detectChanges();
    expect(names()).toEqual(['Hala Mostafa', 'Nour Samir']);
    expect(pins()[0].classList).toContain('chosen');
    expect(circles).toEqual([]);
    pins()[1].click();
    harness.detectChanges();
    expect(circles).toEqual([10_000]);
    [...page().querySelectorAll<HTMLButtonElement>('.map-list button')].find((it) => it.textContent!.includes('Show all'))!.click();
    harness.detectChanges();
    expect(names()).toHaveLength(3);

    // Only on this page: nothing is asked again.
    await harness.navigateByUrl('/teachers-map?status=ACTIVE&subject=MATH&q=a&place=STUDENT_HOME');
    harness.detectChanges();
    expect(names()).toEqual(['Hala Mostafa']);
    expect(pins()).toHaveLength(1);
    server.expectNone((it) => it.url === '/api/teacher-locations');
    expect(load).toHaveBeenCalledExactlyOnceWith('test-key', 'en');
  });

  it('lists teachers without a map while there is no key', async () => {
    const load = vi.spyOn(TestBed.inject(GoogleMaps), 'load');
    await harness.navigateByUrl('/teachers-map');
    server.expectOne('/api/teacher-locations').flush(ok([{ id: 't1', fullName: 'Hala Mostafa', status: 'ACTIVE', takingNewStudents: true, subjects: [], places: [] }]));
    server.expectOne('/api/teacher-locations/map-settings').flush(ok({ googleMapsKey: null }));
    await settle();
    harness.detectChanges();
    expect(text()).toContain('GOOGLE_MAPS_API_KEY');
    expect(text()).toContain('Hala Mostafa');
    expect(load).not.toHaveBeenCalled();
  });
});
