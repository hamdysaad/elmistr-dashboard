import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { I18n } from './i18n';
import {
  AppSetting, AppVersion, AttendanceHistory, Audit, AuditedKind, AuditLogEntry, BaseResponse, Booking, BookingDetails, CatalogEntry, CatalogFilter, CatalogKind,
  CatalogOption, Center, CenterMedia, CenterOption, CenterStudent, CenterTeacher, Child, ChildDetails, ChildFilter,
  CodeProvider, CodeSettings, CreateCatalogEntry, CreateUser, DeletedKind, DeletedRecord, GroupDetails, GroupFilter,
  GroupOverview, GroupStudent, ListFilter, ListScope, Memberships, Money, MoneyFilter, OnlinePayment, OtpChannel, Page, Parent, Payment, PaymentGateway, PaymentSettings, PayoutAccount, PayoutAccountDetails, Permission,
  PlacesAndPrices, Plan, PlanCode, PlanPeriod, PlanSettings, Refund, Role, RoleName,
  SaveGroup, SaveSlot, Season, SeasonDetails, SeasonOverview, SeasonOwner, SeasonSlot, SessionDetails, SessionFilter, SessionOverview,
  StoreAccount, StorePurchase, StoreSettings, StoreType, Student, StudyGroup, Subscription, TeacherFile, TeacherLocation, TeacherOption, TeacherPlanDetails, TeacherProfile, TeacherSessionFilter, TeachingGroup, TeachingSession, UpdateCatalogEntry,
  UpdateCenter, UpdateUser, User, UserFilter, UserStatus,
} from './models';

type Params = Record<string, string | number | boolean>;

export const dataOf = <T>(response: BaseResponse<T>): T => response.data;

/** Leaves out empty filters. */
const listParams = (filter: object): Params => ({ size: 20, ...Object.fromEntries(Object.entries(filter).filter(([, value]) => value)) });

const centerUrl = (id: string | null) => (id === null ? '/api/me/center' : `/api/centers/${id}`);

const teacherUrl = (id: string, atMyCenter: boolean) => (atMyCenter ? `/api/me/center/teachers/${id}` : `/api/users/${id}`);

const MY_TEACHING = '/api/me/teacher';

const scopeUrl = (scope: ListScope) => ({ ALL: '/api', MY_CENTER: centerUrl(null), MINE: MY_TEACHING })[scope];

const seasonOwnerUrl = (owner: SeasonOwner) => {
  switch (owner.kind) {
    case 'MY_CENTER': return centerUrl(null);
    case 'ME': return MY_TEACHING;
    case 'CENTER': return centerUrl(owner.id);
    case 'TEACHER': return teacherUrl(owner.id, false);
    case 'TEACHER_AT_MY_CENTER': return teacherUrl(owner.id, true);
  }
};

const studentUrl = (kind: Student['kind'], id: string, atMyCenter: boolean) =>
  atMyCenter ? `/api/me/center/students/${kind}/${id}` : `/api/${kind === 'CHILD' ? 'children' : 'users'}/${id}`;

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  users(filter: UserFilter): Observable<Page<User>> {
    return this.get<Page<User>>('/api/users', { params: listParams(filter) });
  }

  user(id: string): Observable<User> {
    return this.get<User>(`/api/users/${id}`);
  }

  children(userId: string): Observable<Child[]> {
    return this.get<Child[]>(`/api/users/${userId}/children`);
  }

  allChildren(filter: ChildFilter): Observable<Page<ChildDetails>> {
    return this.get<Page<ChildDetails>>('/api/children', { params: listParams(filter) });
  }

  /** All of them, or with [own] those of the teacher or center that is signed in. */
  parents(own: boolean, filter: ListFilter): Observable<Page<Parent>> {
    return this.get<Page<Parent>>(own ? '/api/me/parents' : '/api/parents', { params: listParams(filter) });
  }

  parentsOfTeacher(id: string, page: number, search: string): Observable<Page<Parent>> {
    return this.get<Page<Parent>>(`/api/users/${id}/parents`, { params: listParams({ page, search }) });
  }

  child(id: string): Observable<ChildDetails> {
    return this.get<ChildDetails>(`/api/children/${id}`);
  }

  teacherProfile(userId: string): Observable<TeacherProfile> {
    return this.get<TeacherProfile>(`/api/users/${userId}/teacher-profile`);
  }

  updateTeaching(userId: string, teaching: { subjects: string[]; grades: string[] }): Observable<TeacherProfile> {
    return this.put<TeacherProfile>(`/api/users/${userId}/teaching`, teaching);
  }

  placesAndPrices(userId: string): Observable<PlacesAndPrices> {
    return this.get<PlacesAndPrices>(`/api/users/${userId}/places-and-prices`);
  }

  seasons(owner: SeasonOwner): Observable<Season[]> {
    return this.get<Season[]>(`${seasonOwnerUrl(owner)}/seasons`);
  }

  season(owner: SeasonOwner, id: string): Observable<SeasonDetails> {
    return this.get<SeasonDetails>(`${seasonOwnerUrl(owner)}/seasons/${id}`);
  }

  /** Adds one without an [id]. */
  saveSeason(owner: SeasonOwner, id: string | null, dates: { startDate: string; endDate: string }): Observable<Season> {
    const url = `${seasonOwnerUrl(owner)}/seasons`;
    return id ? this.patch<Season>(`${url}/${id}`, dates) : this.post<Season>(url, dates);
  }

  seasonSlots(owner: SeasonOwner, seasonId: string): Observable<SeasonSlot[]> {
    return this.get<SeasonSlot[]>(`${seasonOwnerUrl(owner)}/seasons/${seasonId}/slots`);
  }

  addSlots(owner: SeasonOwner, seasonId: string, slots: SaveSlot[]): Observable<SeasonSlot[]> {
    return this.post<SeasonSlot[]>(`${seasonOwnerUrl(owner)}/seasons/${seasonId}/slots`, { slots });
  }

  updateSlot(owner: SeasonOwner, id: string, slot: SaveSlot): Observable<SeasonSlot> {
    return this.put<SeasonSlot>(`${seasonOwnerUrl(owner)}/slots/${id}`, slot);
  }

  group(owner: SeasonOwner, id: string): Observable<GroupDetails> {
    return this.get<GroupDetails>(`${seasonOwnerUrl(owner)}/groups/${id}`);
  }

  addGroup(owner: SeasonOwner, seasonId: string, group: SaveGroup): Observable<TeachingGroup> {
    return this.post<TeachingGroup>(`${seasonOwnerUrl(owner)}/seasons/${seasonId}/groups`, group);
  }

  updateGroup(owner: SeasonOwner, id: string, group: SaveGroup): Observable<TeachingGroup> {
    return this.patch<TeachingGroup>(`${seasonOwnerUrl(owner)}/groups/${id}`, group);
  }

  deleteFromSeason(owner: SeasonOwner, kind: 'seasons' | 'groups' | 'slots', id: string): Observable<void> {
    return this.delete<void>(`${seasonOwnerUrl(owner)}/${kind}/${id}`);
  }

  /** Everyone in it: someone left out leaves the group. */
  saveGroupStudents(owner: SeasonOwner, id: string, students: Pick<GroupStudent, 'kind' | 'id'>[]): Observable<GroupDetails> {
    return this.put<GroupDetails>(`${seasonOwnerUrl(owner)}/groups/${id}/students`, { students });
  }

  updateGroupStudent(owner: SeasonOwner, groupId: string, student: Pick<GroupStudent, 'kind' | 'id'>, change: Partial<Pick<GroupStudent, 'paysFor' | 'paidInCash'>>): Observable<GroupStudent> {
    return this.patch<GroupStudent>(`${seasonOwnerUrl(owner)}/groups/${groupId}/students/${student.kind}/${student.id}`, change);
  }

  /** For a center account, only those that its teacher has at the center. */
  sessions(teacherId: string, filter: TeacherSessionFilter, atMyCenter: boolean): Observable<Page<TeachingSession>> {
    return this.get<Page<TeachingSession>>(`${teacherUrl(teacherId, atMyCenter)}/sessions`, { params: listParams({ size: 10, ...filter }) });
  }

  session(teacherId: string, id: string, atMyCenter: boolean): Observable<SessionDetails> {
    return this.get<SessionDetails>(`${teacherUrl(teacherId, atMyCenter)}/sessions/${id}`);
  }

  /** Those of all teachers. For a center account, only those that meet there. The same goes for the one below. */
  mapSettings(): Observable<{ googleMapsKey: string | null }> {
    return this.get<{ googleMapsKey: string | null }>('/api/teacher-locations/map-settings');
  }

  /** All that match, because a map has no pages. */
  teacherLocations(filter: { search: string; status: string; subject: string; grade: string }): Observable<TeacherLocation[]> {
    return this.get<TeacherLocation[]>('/api/teacher-locations', { params: Object.fromEntries(Object.entries(filter).filter(([, value]) => value)) });
  }

  allGroups(filter: GroupFilter, scope: ListScope): Observable<Page<GroupOverview>> {
    return this.get<Page<GroupOverview>>(`${scopeUrl(scope)}/groups`, { params: listParams(filter) });
  }

  /** Without the teacher when they are my own. */
  allSessions(filter: SessionFilter, scope: ListScope): Observable<Page<SessionOverview>> {
    if (scope !== 'MINE') return this.get<Page<SessionOverview>>(`${scopeUrl(scope)}/sessions`, { params: listParams(filter) });
    return this.get<Page<TeachingSession>>(`${MY_TEACHING}/sessions`, { params: listParams(filter) }).pipe(
      map((page) => ({ ...page, items: page.items.map((session) => ({ session, teacher: null })) })),
    );
  }

  mySession(id: string): Observable<SessionDetails> {
    return this.get<SessionDetails>(`${MY_TEACHING}/sessions/${id}`);
  }

  /** The seasons of those groups. */
  seasonsToFilter(filter: { id?: string; search?: string }, scope: ListScope): Observable<Page<SeasonOverview>> {
    return this.get<Page<SeasonOverview>>(`${scopeUrl(scope)}/groups/seasons`, { params: listParams(filter) });
  }

  sessionAtMyCenter(id: string): Observable<SessionDetails> {
    return this.get<SessionDetails>(`${centerUrl(null)}/sessions/${id}`);
  }

  files(userId: string): Observable<TeacherFile[]> {
    return this.get<TeacherFile[]>(`/api/users/${userId}/files`);
  }

  fileContent(userId: string, fileId: string): Observable<Blob> {
    return this.http.get(`/api/users/${userId}/files/${fileId}`, { responseType: 'blob' });
  }

  checkFile(userId: string, fileId: string): Observable<TeacherFile> {
    return this.post<TeacherFile>(`/api/users/${userId}/files/${fileId}/check`, null);
  }

  rejectTeacher(userId: string, reason: string): Observable<User> {
    return this.post<User>(`/api/users/${userId}/reject`, { reason });
  }

  centers(filter: CatalogFilter): Observable<Page<Center>> {
    return this.get<Page<Center>>('/api/centers', { params: listParams(filter) });
  }

  center(id: string): Observable<Center> {
    return this.get<Center>(`/api/centers/${id}`);
  }

  createCenter(center: UpdateCenter): Observable<Center> {
    return this.post<Center>('/api/centers', center);
  }

  setCenterActive(id: string, active: boolean): Observable<Center> {
    return this.put<Center>(`/api/centers/${id}/status`, { active });
  }

  /** With [id] null, for the center that is signed in. */
  updateCenter(id: string | null, changes: UpdateCenter): Observable<Center> {
    return this.patch<Center>(centerUrl(id), changes);
  }

  deleteCenter(id: string): Observable<void> {
    return this.delete<void>(`/api/centers/${id}`);
  }

  centerTeachers(id: string, page: number, search = ''): Observable<Page<User>> {
    return this.get<Page<User>>(`/api/centers/${id}/teachers`, { params: listParams({ page, search }) });
  }

  /** The people who sign in for a center. */
  centerAccounts(id: string): Observable<User[]> {
    return this.get<User[]>(`/api/centers/${id}/accounts`);
  }

  addCenterAccount(id: string, account: Omit<CreateUser, 'roles'>): Observable<User> {
    return this.post<User>(`/api/centers/${id}/accounts`, account);
  }

  resetCenterAccountPassword(id: string, accountId: string, password: string): Observable<void> {
    return this.put<void>(`/api/centers/${id}/accounts/${accountId}/password`, { password });
  }

  /** For center accounts. */
  myCenter(): Observable<Center> {
    return this.get<Center>('/api/me/center');
  }

  myCenterTeachers(filter: ListFilter): Observable<Page<TeacherOption>> {
    return this.get<Page<TeacherOption>>('/api/me/center/teachers', { params: listParams(filter) });
  }

  myCenterTeacher(id: string): Observable<CenterTeacher> {
    return this.get<CenterTeacher>(`/api/me/center/teachers/${id}`);
  }

  myCenterTeacherStudents(id: string, page: number): Observable<Page<Student>> {
    return this.get<Page<Student>>(`/api/me/center/teachers/${id}/students`, { params: listParams({ page }) });
  }

  /** For a center account, only the groups that meet there. */
  studyGroups(kind: Student['kind'], id: string, atMyCenter: boolean): Observable<StudyGroup[]> {
    return this.get<StudyGroup[]>(`${studentUrl(kind, id, atMyCenter)}/study-groups`);
  }

  attendance(kind: Student['kind'], id: string, page: number, atMyCenter: boolean): Observable<AttendanceHistory> {
    return this.get<AttendanceHistory>(`${studentUrl(kind, id, atMyCenter)}/attendance`, { params: { page, size: 10 } });
  }

  myCenterStudent(kind: Student['kind'], id: string): Observable<CenterStudent> {
    return this.get<CenterStudent>(`/api/me/center/students/${kind}/${id}`);
  }

  audit(kind: AuditedKind, id: string): Observable<Audit> {
    return this.get<Audit>(`/api/audit/${kind}/${id}`);
  }

  auditLog(kind: AuditedKind, id: string, page: number): Observable<Page<AuditLogEntry>> {
    return this.get<Page<AuditLogEntry>>(`/api/audit/${kind}/${id}/log`, { params: { size: 10, page } });
  }

  addMyCenterStudent(identifier: string, name: string): Observable<CenterStudent> {
    return this.post<CenterStudent>('/api/me/center/students', { identifier, name });
  }

  removeMyCenterStudent(kind: Student['kind'], id: string): Observable<void> {
    return this.delete<void>(`/api/me/center/students/${kind}/${id}`);
  }

  /** For teachers and center accounts. */
  myStudents(filter: ListFilter): Observable<Page<Student>> {
    return this.get<Page<Student>>('/api/me/students', { params: listParams(filter) });
  }

  /** Open to admins who cannot manage centers. Only those switched on. */
  centerOptions(search: string): Observable<Page<CenterOption>> {
    return this.get<Page<CenterOption>>('/api/centers/options', { params: listParams({ search }) });
  }

  /** With [id] null, for the center that is signed in. */
  addCenterMedia(id: string | null, file: File): Observable<CenterMedia> {
    const form = new FormData();
    form.append('file', file);
    return this.post<CenterMedia>(`${centerUrl(id)}/media`, form);
  }

  centerMedia(id: string, mediaId: string): Observable<Blob> {
    return this.http.get(`/api/centers/${id}/media/${mediaId}`, { responseType: 'blob' });
  }

  deleteCenterMedia(id: string | null, mediaId: string): Observable<void> {
    return this.delete<void>(`${centerUrl(id)}/media/${mediaId}`);
  }

  /** Who learns with a teacher or at a center. */
  students(of: 'users' | 'centers', id: string, page: number, search = '', grade = ''): Observable<Page<Student>> {
    return this.get<Page<Student>>(`/api/${of}/${id}/students`, { params: listParams({ page, search, grade }) });
  }

  memberships(of: 'users' | 'children', id: string): Observable<Memberships> {
    return this.get<Memberships>(`/api/${of}/${id}/memberships`);
  }

  join(of: 'users' | 'children', id: string, what: keyof Memberships, whatId: string): Observable<void> {
    return this.put<void>(`/api/${of}/${id}/${what}/${whatId}`, null);
  }

  leave(of: 'users' | 'children', id: string, what: keyof Memberships, whatId: string): Observable<void> {
    return this.delete<void>(`/api/${of}/${id}/${what}/${whatId}`);
  }

  addToCenter(centerId: string, teacherId: string): Observable<void> {
    return this.put<void>(`/api/centers/${centerId}/teachers/${teacherId}`, null);
  }

  removeFromCenter(centerId: string, teacherId: string): Observable<void> {
    return this.delete<void>(`/api/centers/${centerId}/teachers/${teacherId}`);
  }

  catalog(kind: CatalogKind, filter: CatalogFilter): Observable<Page<CatalogEntry>> {
    return this.get<Page<CatalogEntry>>(`/api/${kind}`, { params: listParams(filter) });
  }

  createEntry(kind: CatalogKind, entry: CreateCatalogEntry): Observable<CatalogEntry> {
    return this.post<CatalogEntry>(`/api/${kind}`, entry);
  }

  updateEntry(kind: CatalogKind, id: string, changes: UpdateCatalogEntry): Observable<CatalogEntry> {
    return this.patch<CatalogEntry>(`/api/${kind}/${id}`, changes);
  }

  deleteEntry(kind: CatalogKind, id: string): Observable<void> {
    return this.delete<void>(`/api/${kind}/${id}`);
  }

  appVersions(): Observable<AppVersion[]> {
    return this.get<Page<AppVersion>>('/api/app-versions', { params: listParams({ size: 100 }) }).pipe(map((page) => page.items));
  }

  createAppVersion(version: Omit<AppVersion, 'id'>): Observable<AppVersion> {
    return this.post<AppVersion>('/api/app-versions', version);
  }

  /** An empty text removes what was there. */
  updateAppVersion(id: string, changes: Partial<Omit<AppVersion, 'id' | 'app' | 'platform'>>): Observable<AppVersion> {
    return this.patch<AppVersion>(`/api/app-versions/${id}`, changes);
  }

  deleteAppVersion(id: string): Observable<void> {
    return this.delete<void>(`/api/app-versions/${id}`);
  }

  appSettings(): Observable<AppSetting[]> {
    return this.get<Page<AppSetting>>('/api/app-settings', { params: listParams({ size: 100 }) }).pipe(map((page) => page.items));
  }

  createAppSetting(setting: Omit<AppSetting, 'id'>): Observable<AppSetting> {
    return this.post<AppSetting>('/api/app-settings', setting);
  }

  /** An empty text removes what was there. */
  updateAppSetting(id: string, changes: Partial<Omit<AppSetting, 'id' | 'name'>>): Observable<AppSetting> {
    return this.patch<AppSetting>(`/api/app-settings/${id}`, changes);
  }

  deleteAppSetting(id: string): Observable<void> {
    return this.delete<void>(`/api/app-settings/${id}`);
  }

  deleted(kind: DeletedKind, filter: ListFilter): Observable<Page<DeletedRecord>> {
    return this.get<Page<DeletedRecord>>(`/api/deleted/${kind}`, { params: listParams(filter) });
  }

  restore(kind: DeletedKind, id: string): Observable<void> {
    return this.post<void>(`/api/deleted/${kind}/${id}/restore`, null);
  }

  /** In the chosen language and in order. This list is open to admins who cannot manage it. */
  catalogOptions(kind: CatalogKind): Observable<CatalogOption[]> {
    return this.get<CatalogOption[]>(`/api/${kind}/options`);
  }

  createUser(user: CreateUser): Observable<User> {
    return this.post<User>('/api/users', user);
  }

  updateUser(id: string, changes: UpdateUser): Observable<User> {
    return this.patch<User>(`/api/users/${id}`, changes);
  }

  updateStatus(id: string, status: UserStatus): Observable<User> {
    return this.put<User>(`/api/users/${id}/status`, { status });
  }

  updateRoles(id: string, roles: RoleName[]): Observable<User> {
    return this.put<User>(`/api/users/${id}/roles`, { roles });
  }

  roles(): Observable<Role[]> {
    return this.get<Role[]>('/api/roles');
  }

  updatePermissions(role: RoleName, permissions: Permission[]): Observable<Role> {
    return this.put<Role>(`/api/roles/${role}/permissions`, { permissions });
  }

  codeSettings(): Observable<CodeSettings> {
    return this.get<CodeSettings>('/api/code-providers');
  }

  /** An empty secret keeps the saved one. */
  updateCodeProvider(id: string, settings: Record<string, string>): Observable<CodeProvider> {
    return this.patch<CodeProvider>(`/api/code-providers/${id}`, { settings });
  }

  setCodeProviderActive(id: string, active: boolean): Observable<CodeProvider> {
    return this.put<CodeProvider>(`/api/code-providers/${id}/status`, { active });
  }

  testCodeProvider(id: string, to: string): Observable<{ sent: boolean; error: string | null }> {
    return this.post<{ sent: boolean; error: string | null }>(`/api/code-providers/${id}/test`, { to });
  }

  orderCodeProviders(channel: OtpChannel, providers: string[]): Observable<CodeSettings> {
    return this.put<CodeSettings>(`/api/code-providers/channels/${channel}/providers`, { providers });
  }

  setCodeChannelActive(channel: OtpChannel, active: boolean): Observable<CodeSettings> {
    return this.put<CodeSettings>(`/api/code-providers/channels/${channel}/status`, { active });
  }

  orderCodeChannels(channels: OtpChannel[]): Observable<CodeSettings> {
    return this.put<CodeSettings>('/api/code-providers/channels', { channels });
  }

  planSettings(): Observable<PlanSettings> {
    return this.get<PlanSettings>('/api/plans');
  }

  setPlanLimits(active: boolean): Observable<PlanSettings> {
    return this.put<PlanSettings>('/api/plans/limits', { active });
  }

  updatePlan(plan: Plan): Observable<PlanSettings> {
    const { code, ...changes } = plan;
    return this.put<PlanSettings>(`/api/plans/${code}`, changes);
  }

  teacherPlan(teacherId: string): Observable<TeacherPlanDetails> {
    return this.get<TeacherPlanDetails>(`/api/users/${teacherId}/plan`);
  }

  /** The plan they already have is made longer. */
  givePlan(teacherId: string, plan: PlanCode, period: PlanPeriod): Observable<TeacherPlanDetails> {
    return this.post<TeacherPlanDetails>(`/api/users/${teacherId}/plan`, { plan, period });
  }

  /** Only after the ended plan was paid in cash. */
  renewPlan(teacherId: string): Observable<TeacherPlanDetails> {
    return this.post<TeacherPlanDetails>(`/api/users/${teacherId}/plan/renewal`, {});
  }

  endPlan(teacherId: string): Observable<void> {
    return this.delete<void>(`/api/users/${teacherId}/plan`);
  }

  subscriptions(filter: object): Observable<Page<Subscription>> {
    return this.get<Page<Subscription>>('/api/subscriptions', { params: listParams(filter) });
  }

  /** Of everyone, or with [mine] those of the teacher who is signed in. The same goes for the one below. */
  bookings(filter: MoneyFilter, mine = false): Observable<Page<Booking>> {
    return this.get<Page<Booking>>(`${mine ? MY_TEACHING : '/api'}/bookings`, { params: listParams(filter) });
  }

  booking(id: string, mine = false): Observable<BookingDetails> {
    return this.get<BookingDetails>(`${mine ? MY_TEACHING : '/api'}/bookings/${id}`);
  }

  /** With a [groupId] when the parent asked for free times. This and those below are for the teacher of the booking. */
  acceptBooking(id: string, groupId: string | null): Observable<BookingDetails> {
    return this.post<BookingDetails>(`${MY_TEACHING}/bookings/${id}/accept`, { groupId });
  }

  declineBooking(id: string, answer: { reason: string; message: string }): Observable<BookingDetails> {
    return this.post<BookingDetails>(`${MY_TEACHING}/bookings/${id}/decline`, answer);
  }

  /** Another group of the same season, which the parent has to agree to. */
  offerGroup(id: string, groupId: string): Observable<BookingDetails> {
    return this.post<BookingDetails>(`${MY_TEACHING}/bookings/${id}/offer`, { groupId });
  }

  /** For a late payment: keeps the seat for 7 days from today, or takes the student out of the group. */
  latePayment(paymentId: string, what: 'more-time' | 'free-seat'): Observable<BookingDetails> {
    return this.post<BookingDetails>(`${MY_TEACHING}/payments/${paymentId}/${what}`, null);
  }

  markRefunded(refundId: string, method: 'CASH' | 'TRANSFER'): Observable<Refund> {
    return this.post<Refund>(`${MY_TEACHING}/refunds/${refundId}/refunded`, { method });
  }

  /** The cash arrived, or it was marked by mistake. */
  markPaid(paymentId: string, paid: boolean): Observable<BookingDetails> {
    const url = `${MY_TEACHING}/payments/${paymentId}/paid`;
    return paid ? this.post<BookingDetails>(url, null) : this.delete<BookingDetails>(url);
  }

  payments(filter: MoneyFilter): Observable<Page<Payment>> {
    return this.get<Page<Payment>>('/api/payments', { params: listParams(filter) });
  }

  refunds(filter: MoneyFilter): Observable<Page<Refund>> {
    return this.get<Page<Refund>>('/api/refunds', { params: listParams(filter) });
  }

  /** Of everyone, or of one teacher or parent. The dates only limit what was received and refunded. */
  money(filter: Pick<MoneyFilter, 'teacherId' | 'userId' | 'from' | 'to'>): Observable<Money> {
    return this.get<Money>('/api/payments/totals', { params: Object.fromEntries(Object.entries(filter).filter(([, value]) => value)) });
  }

  /** `needsReview` is `true` for money that has to go back. */
  onlinePayments(filter: MoneyFilter & { needsReview?: string }): Observable<Page<OnlinePayment>> {
    return this.get<Page<OnlinePayment>>('/api/online-payments', { params: listParams(filter) });
  }

  markOnlinePaymentReviewed(id: string): Observable<void> {
    return this.put<void>(`/api/online-payments/${id}/reviewed`, {});
  }

  payoutAccounts(filter: object): Observable<Page<PayoutAccount>> {
    return this.get<Page<PayoutAccount>>('/api/payout-accounts', { params: listParams(filter) });
  }

  payoutAccount(teacherId: string): Observable<PayoutAccountDetails> {
    return this.get<PayoutAccountDetails>(`/api/payout-accounts/${teacherId}`);
  }

  checkPayoutAccount(teacherId: string, answer: { approved: boolean; merchantId: string | null; reason: string | null }): Observable<PayoutAccountDetails> {
    return this.put<PayoutAccountDetails>(`/api/payout-accounts/${teacherId}/check`, answer);
  }

  storeSettings(): Observable<StoreSettings> {
    return this.get<StoreSettings>('/api/stores');
  }

  /** Empty secrets keep what is saved. */
  updateStore(type: StoreType, changes: { settings?: Record<string, string>; allowsTests?: boolean }): Observable<StoreAccount> {
    return this.patch<StoreAccount>(`/api/stores/${type}`, changes);
  }

  setStoreActive(type: StoreType, active: boolean): Observable<StoreAccount> {
    return this.put<StoreAccount>(`/api/stores/${type}/status`, { active });
  }

  storePurchases(filter: object): Observable<Page<StorePurchase>> {
    return this.get<Page<StorePurchase>>('/api/store-purchases', { params: listParams(filter) });
  }

  markStorePurchaseReviewed(id: string): Observable<void> {
    return this.put<void>(`/api/store-purchases/${id}/reviewed`, {});
  }

  paymentSettings(): Observable<PaymentSettings> {
    return this.get<PaymentSettings>('/api/payment-gateways');
  }

  /** An empty secret keeps the saved one. */
  updatePaymentGateway(id: string, settings: Record<string, string>): Observable<PaymentGateway> {
    return this.patch<PaymentGateway>(`/api/payment-gateways/${id}`, { settings });
  }

  setPaymentGatewayActive(id: string, active: boolean): Observable<PaymentGateway> {
    return this.put<PaymentGateway>(`/api/payment-gateways/${id}/status`, { active });
  }

  orderPaymentGateways(gateways: string[]): Observable<PaymentSettings> {
    return this.put<PaymentSettings>('/api/payment-gateways/order', { gateways });
  }

  updateMe(changes: UpdateUser): Observable<User> {
    return this.patch<User>('/api/me', changes);
  }

  changePassword(currentPassword: string | null, newPassword: string): Observable<void> {
    return this.put<void>('/api/me/password', { currentPassword, newPassword });
  }

  /** The text to show when the code is on its way. */
  /** The ways in which a code to reset a password can be sent, the first one first. */
  resetChannels(): Observable<OtpChannel[]> {
    return this.get<OtpChannel[]>('/api/auth/codes/channels?purpose=RESET_PASSWORD');
  }

  /** Without a channel the server uses the first one. */
  forgotPassword(identifier: string, channel?: OtpChannel): Observable<string> {
    return this.http.post<BaseResponse<null>>('/api/auth/forgot-password', { identifier, channel }).pipe(map(({ message }) => message ?? ''));
  }

  verifyResetCode(identifier: string, code: string): Observable<{ resetToken: string }> {
    return this.post<{ resetToken: string }>('/api/auth/verify-reset-code', { identifier, code });
  }

  resetPassword(resetToken: string, newPassword: string): Observable<void> {
    return this.post<void>('/api/auth/reset-password', { resetToken, newPassword });
  }

  private get<T>(url: string, options?: { params: Params }): Observable<T> {
    return this.http.get<BaseResponse<T>>(url, options).pipe(map(dataOf));
  }

  private post<T>(url: string, body: unknown): Observable<T> {
    return this.http.post<BaseResponse<T>>(url, body).pipe(map(dataOf));
  }

  private put<T>(url: string, body: unknown): Observable<T> {
    return this.http.put<BaseResponse<T>>(url, body).pipe(map(dataOf));
  }

  private patch<T>(url: string, body: unknown): Observable<T> {
    return this.http.patch<BaseResponse<T>>(url, body).pipe(map(dataOf));
  }

  private delete<T>(url: string): Observable<T> {
    return this.http.delete<BaseResponse<T>>(url).pipe(map(dataOf));
  }
}

export interface ApiError {
  message: string;
  fields: Record<string, string>;
}

/** The backend already sends its messages in the chosen language. */
@Injectable({ providedIn: 'root' })
export class ApiErrors {
  private readonly i18n = inject(I18n);

  read(error: unknown): ApiError {
    const body = error instanceof HttpErrorResponse ? error.error : null;
    if (typeof body?.message === 'string' && typeof body?.code === 'string') {
      return { message: body.message, fields: body.errors ?? {} };
    }
    return { message: this.i18n.t('networkError'), fields: {} };
  }
}
