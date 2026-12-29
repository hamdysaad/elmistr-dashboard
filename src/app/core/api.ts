import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { I18n } from './i18n';
import {
  Audit, AuditedKind, AuditLogEntry, CatalogEntry, CatalogFilter, CatalogKind, CatalogOption, Center, CenterMedia,
  CenterOption, CenterStudent, CenterTeacher, Child, ChildDetails, ChildFilter, CreateCatalogEntry, CreateUser,
  GroupStudent, ListFilter, Memberships, Page, Permission, PlacesAndPrices, Role, RoleName, Student, StudyGroup, TeacherFile,
  TeacherOption, TeacherProfile, TeachingGroup, TeachingSession, UpdateCatalogEntry, UpdateCenter, UpdateUser, User,
  UserFilter, UserStatus,
} from './models';

/** Leaves out empty filters. */
const listParams = (filter: object) => ({ size: 20, ...Object.fromEntries(Object.entries(filter).filter(([, value]) => value)) });

const centerUrl = (id: number | null) => (id === null ? '/api/me/center' : `/api/centers/${id}`);

const teacherUrl = (id: number, atMyCenter: boolean) => (atMyCenter ? `/api/me/center/teachers/${id}` : `/api/users/${id}`);

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  users(filter: UserFilter): Observable<Page<User>> {
    return this.http.get<Page<User>>('/api/users', { params: listParams(filter) });
  }

  user(id: number): Observable<User> {
    return this.http.get<User>(`/api/users/${id}`);
  }

  children(userId: number): Observable<Child[]> {
    return this.http.get<Child[]>(`/api/users/${userId}/children`);
  }

  allChildren(filter: ChildFilter): Observable<Page<ChildDetails>> {
    return this.http.get<Page<ChildDetails>>('/api/children', { params: listParams(filter) });
  }

  child(id: number): Observable<ChildDetails> {
    return this.http.get<ChildDetails>(`/api/children/${id}`);
  }

  teacherProfile(userId: number): Observable<TeacherProfile> {
    return this.http.get<TeacherProfile>(`/api/users/${userId}/teacher-profile`);
  }

  updateTeaching(userId: number, teaching: { subjects: string[]; grades: string[] }): Observable<TeacherProfile> {
    return this.http.put<TeacherProfile>(`/api/users/${userId}/teaching`, teaching);
  }

  placesAndPrices(userId: number): Observable<PlacesAndPrices> {
    return this.http.get<PlacesAndPrices>(`/api/users/${userId}/places-and-prices`);
  }

  /** For a center account, only what its teacher has at the center. The same goes for the two below. */
  sessions(teacherId: number, atMyCenter: boolean): Observable<TeachingSession[]> {
    return this.http.get<TeachingSession[]>(`${teacherUrl(teacherId, atMyCenter)}/sessions`);
  }

  session(teacherId: number, id: number, atMyCenter: boolean): Observable<{ session: TeachingSession; groups: TeachingGroup[] }> {
    return this.http.get<{ session: TeachingSession; groups: TeachingGroup[] }>(`${teacherUrl(teacherId, atMyCenter)}/sessions/${id}`);
  }

  group(teacherId: number, id: number, atMyCenter: boolean): Observable<{ group: TeachingGroup; students: GroupStudent[] }> {
    return this.http.get<{ group: TeachingGroup; students: GroupStudent[] }>(`${teacherUrl(teacherId, atMyCenter)}/groups/${id}`);
  }

  files(userId: number): Observable<TeacherFile[]> {
    return this.http.get<TeacherFile[]>(`/api/users/${userId}/files`);
  }

  fileContent(userId: number, fileId: number): Observable<Blob> {
    return this.http.get(`/api/users/${userId}/files/${fileId}`, { responseType: 'blob' });
  }

  checkFile(userId: number, fileId: number): Observable<TeacherFile> {
    return this.http.post<TeacherFile>(`/api/users/${userId}/files/${fileId}/check`, null);
  }

  rejectTeacher(userId: number, reason: string): Observable<User> {
    return this.http.post<User>(`/api/users/${userId}/reject`, { reason });
  }

  centers(filter: CatalogFilter): Observable<Page<Center>> {
    return this.http.get<Page<Center>>('/api/centers', { params: listParams(filter) });
  }

  center(id: number): Observable<Center> {
    return this.http.get<Center>(`/api/centers/${id}`);
  }

  createCenter(center: UpdateCenter): Observable<Center> {
    return this.http.post<Center>('/api/centers', center);
  }

  setCenterActive(id: number, active: boolean): Observable<Center> {
    return this.http.put<Center>(`/api/centers/${id}/status`, { active });
  }

  /** With [id] null, for the center that is signed in. */
  updateCenter(id: number | null, changes: UpdateCenter): Observable<Center> {
    return this.http.patch<Center>(centerUrl(id), changes);
  }

  deleteCenter(id: number): Observable<void> {
    return this.http.delete<void>(`/api/centers/${id}`);
  }

  centerTeachers(id: number, page: number): Observable<Page<User>> {
    return this.http.get<Page<User>>(`/api/centers/${id}/teachers`, { params: listParams({ page }) });
  }

  /** The people who sign in for a center. */
  centerAccounts(id: number): Observable<User[]> {
    return this.http.get<User[]>(`/api/centers/${id}/accounts`);
  }

  addCenterAccount(id: number, account: Omit<CreateUser, 'roles'>): Observable<User> {
    return this.http.post<User>(`/api/centers/${id}/accounts`, account);
  }

  resetCenterAccountPassword(id: number, accountId: number, password: string): Observable<void> {
    return this.http.put<void>(`/api/centers/${id}/accounts/${accountId}/password`, { password });
  }

  /** For center accounts. */
  myCenter(): Observable<Center> {
    return this.http.get<Center>('/api/me/center');
  }

  myCenterTeachers(filter: ListFilter): Observable<Page<TeacherOption>> {
    return this.http.get<Page<TeacherOption>>('/api/me/center/teachers', { params: listParams(filter) });
  }

  myCenterTeacher(id: number): Observable<CenterTeacher> {
    return this.http.get<CenterTeacher>(`/api/me/center/teachers/${id}`);
  }

  myCenterTeacherStudents(id: number, page: number): Observable<Page<Student>> {
    return this.http.get<Page<Student>>(`/api/me/center/teachers/${id}/students`, { params: listParams({ page }) });
  }

  /** For a center account, only the groups that meet there. */
  studyGroups(kind: Student['kind'], id: number, atMyCenter: boolean): Observable<StudyGroup[]> {
    const student = atMyCenter ? `/api/me/center/students/${kind}/${id}` : `/api/${kind === 'CHILD' ? 'children' : 'users'}/${id}`;
    return this.http.get<StudyGroup[]>(`${student}/study-groups`);
  }

  myCenterStudent(kind: Student['kind'], id: number): Observable<CenterStudent> {
    return this.http.get<CenterStudent>(`/api/me/center/students/${kind}/${id}`);
  }

  audit(kind: AuditedKind, id: number): Observable<Audit> {
    return this.http.get<Audit>(`/api/audit/${kind}/${id}`);
  }

  auditLog(kind: AuditedKind, id: number, page: number): Observable<Page<AuditLogEntry>> {
    return this.http.get<Page<AuditLogEntry>>(`/api/audit/${kind}/${id}/log`, { params: { size: 10, page } });
  }

  addMyCenterStudent(identifier: string, name: string): Observable<CenterStudent> {
    return this.http.post<CenterStudent>('/api/me/center/students', { identifier, name });
  }

  removeMyCenterStudent(kind: Student['kind'], id: number): Observable<void> {
    return this.http.delete<void>(`/api/me/center/students/${kind}/${id}`);
  }

  /** For teachers and center accounts. */
  myStudents(filter: ListFilter): Observable<Page<Student>> {
    return this.http.get<Page<Student>>('/api/me/students', { params: listParams(filter) });
  }

  /** Open to admins who cannot manage centers. Only those switched on. */
  centerOptions(search: string): Observable<Page<CenterOption>> {
    return this.http.get<Page<CenterOption>>('/api/centers/options', { params: listParams({ search }) });
  }

  /** With [id] null, for the center that is signed in. */
  addCenterMedia(id: number | null, file: File): Observable<CenterMedia> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<CenterMedia>(`${centerUrl(id)}/media`, form);
  }

  centerMedia(id: number, mediaId: number): Observable<Blob> {
    return this.http.get(`/api/centers/${id}/media/${mediaId}`, { responseType: 'blob' });
  }

  deleteCenterMedia(id: number | null, mediaId: number): Observable<void> {
    return this.http.delete<void>(`${centerUrl(id)}/media/${mediaId}`);
  }

  /** Who learns with a teacher or at a center. */
  students(of: 'users' | 'centers', id: number, page: number): Observable<Page<Student>> {
    return this.http.get<Page<Student>>(`/api/${of}/${id}/students`, { params: listParams({ page }) });
  }

  memberships(of: 'users' | 'children', id: number): Observable<Memberships> {
    return this.http.get<Memberships>(`/api/${of}/${id}/memberships`);
  }

  join(of: 'users' | 'children', id: number, what: keyof Memberships, whatId: number): Observable<void> {
    return this.http.put<void>(`/api/${of}/${id}/${what}/${whatId}`, null);
  }

  leave(of: 'users' | 'children', id: number, what: keyof Memberships, whatId: number): Observable<void> {
    return this.http.delete<void>(`/api/${of}/${id}/${what}/${whatId}`);
  }

  addToCenter(centerId: number, teacherId: number): Observable<void> {
    return this.http.put<void>(`/api/centers/${centerId}/teachers/${teacherId}`, null);
  }

  removeFromCenter(centerId: number, teacherId: number): Observable<void> {
    return this.http.delete<void>(`/api/centers/${centerId}/teachers/${teacherId}`);
  }

  catalog(kind: CatalogKind, filter: CatalogFilter): Observable<Page<CatalogEntry>> {
    return this.http.get<Page<CatalogEntry>>(`/api/${kind}`, { params: listParams(filter) });
  }

  createEntry(kind: CatalogKind, entry: CreateCatalogEntry): Observable<CatalogEntry> {
    return this.http.post<CatalogEntry>(`/api/${kind}`, entry);
  }

  updateEntry(kind: CatalogKind, id: number, changes: UpdateCatalogEntry): Observable<CatalogEntry> {
    return this.http.patch<CatalogEntry>(`/api/${kind}/${id}`, changes);
  }

  deleteEntry(kind: CatalogKind, id: number): Observable<void> {
    return this.http.delete<void>(`/api/${kind}/${id}`);
  }

  /** In the chosen language and in order. This list is open to admins who cannot manage it. */
  catalogOptions(kind: CatalogKind): Observable<CatalogOption[]> {
    return this.http.get<CatalogOption[]>(`/api/${kind}/options`);
  }

  createUser(user: CreateUser): Observable<User> {
    return this.http.post<User>('/api/users', user);
  }

  updateUser(id: number, changes: UpdateUser): Observable<User> {
    return this.http.patch<User>(`/api/users/${id}`, changes);
  }

  updateStatus(id: number, status: UserStatus): Observable<User> {
    return this.http.put<User>(`/api/users/${id}/status`, { status });
  }

  updateRoles(id: number, roles: RoleName[]): Observable<User> {
    return this.http.put<User>(`/api/users/${id}/roles`, { roles });
  }

  roles(): Observable<Role[]> {
    return this.http.get<Role[]>('/api/roles');
  }

  updatePermissions(role: RoleName, permissions: Permission[]): Observable<Role> {
    return this.http.put<Role>(`/api/roles/${role}/permissions`, { permissions });
  }

  updateMe(changes: UpdateUser): Observable<User> {
    return this.http.patch<User>('/api/me', changes);
  }

  changePassword(currentPassword: string | null, newPassword: string): Observable<void> {
    return this.http.put<void>('/api/me/password', { currentPassword, newPassword });
  }

  forgotPassword(identifier: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>('/api/auth/forgot-password', { identifier });
  }

  verifyResetCode(identifier: string, code: string): Observable<{ resetToken: string }> {
    return this.http.post<{ resetToken: string }>('/api/auth/verify-reset-code', { identifier, code });
  }

  resetPassword(resetToken: string, newPassword: string): Observable<void> {
    return this.http.post<void>('/api/auth/reset-password', { resetToken, newPassword });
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
