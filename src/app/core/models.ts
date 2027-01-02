/** What every endpoint answers with, except those that send a file. */
export interface BaseResponse<T> {
  success: boolean;
  /** Which error it is. Null when it worked. */
  code: string | null;
  message: string | null;
  data: T;
  errors: Record<string, string>;
}

export const ROLES = ['SUPER_ADMIN', 'ADMIN', 'CENTER', 'TEACHER', 'USER'] as const;
export type RoleName = (typeof ROLES)[number];

export const STATUSES = ['ACTIVE', 'PENDING_APPROVAL', 'SUSPENDED'] as const;
export type UserStatus = (typeof STATUSES)[number];

/** As they are grouped on the roles page. */
export const PERMISSION_GROUPS = [
  { name: 'users', permissions: ['USER_READ', 'USER_CREATE', 'USER_UPDATE', 'USER_STATUS_UPDATE', 'USER_ROLE_ASSIGN', 'TEACHER_REVIEW', 'TEACHING_UPDATE'] },
  { name: 'seasonsAndGroups', permissions: ['SEASON_UPDATE'] },
  { name: 'students', permissions: ['CHILD_READ', 'MEMBERSHIP_READ', 'MEMBERSHIP_UPDATE'] },
  {
    name: 'centers',
    permissions: [
      'CENTER_READ', 'CENTER_CREATE', 'CENTER_UPDATE', 'CENTER_STATUS_UPDATE', 'CENTER_DELETE', 'CENTER_TEACHER_UPDATE', 'CENTER_MEDIA_UPDATE',
      'CENTER_ACCOUNT_READ', 'CENTER_ACCOUNT_CREATE', 'CENTER_ACCOUNT_PASSWORD',
    ],
  },
  { name: 'grades', permissions: ['GRADE_READ', 'GRADE_CREATE', 'GRADE_UPDATE', 'GRADE_DELETE'] },
  { name: 'subjects', permissions: ['SUBJECT_READ', 'SUBJECT_CREATE', 'SUBJECT_UPDATE', 'SUBJECT_DELETE'] },
  { name: 'rolesAndPermissions', permissions: ['ROLE_READ', 'ROLE_UPDATE', 'AUDIT_READ', 'RECORD_RESTORE'] },
  { name: 'otp', permissions: ['CODE_PROVIDER_READ', 'CODE_PROVIDER_UPDATE'] },
  { name: 'appsAndGeneral', permissions: ['APP_CONFIG_READ', 'APP_CONFIG_UPDATE'] },
  { name: 'plansAndPayments', permissions: ['BOOKING_READ', 'BOOKING_UPDATE', 'PLAN_READ', 'PLAN_UPDATE', 'PAYMENT_GATEWAY_READ', 'PAYMENT_GATEWAY_UPDATE', 'PAYOUT_ACCOUNT_READ', 'PAYOUT_ACCOUNT_UPDATE'] },
  {
    name: 'ownData',
    permissions: [
      'MY_CHILDREN_READ', 'MY_CHILDREN_CREATE', 'MY_CHILDREN_UPDATE', 'MY_CHILDREN_DELETE', 'MY_MEMBERSHIPS_READ',
      'MY_BOOKINGS_READ', 'MY_BOOKINGS_UPDATE', 'MY_EARNINGS_READ', 'MY_EARNINGS_UPDATE',
      'MY_TEACHING_READ', 'MY_TEACHING_UPDATE', 'MY_DOCUMENTS_READ', 'MY_DOCUMENTS_UPDATE', 'MY_STUDENTS_READ',
      'MY_STUDENTS_UPDATE', 'MY_SEASONS_READ', 'MY_SEASONS_UPDATE',
      'MY_SESSIONS_READ', 'MY_SESSIONS_UPDATE', 'MY_CENTER_READ', 'MY_CENTER_UPDATE',
    ],
  },
] as const;
export type Permission = (typeof PERMISSION_GROUPS)[number]['permissions'][number];

/** Those about a person's own data do nothing for other roles, and only admins can be given those about codes, payment gateways and payout accounts. */
export function appliesTo(permission: Permission, role: RoleName): boolean {
  if (permission.startsWith('CODE_PROVIDER') || permission.startsWith('PAYMENT_GATEWAY') || permission.startsWith('PAYOUT_ACCOUNT')) return role === 'SUPER_ADMIN' || role === 'ADMIN';
  if (!permission.startsWith('MY_')) return true;
  if (permission === 'MY_STUDENTS_READ') return role === 'TEACHER' || role === 'CENTER';
  if (permission === 'MY_STUDENTS_UPDATE' || permission.startsWith('MY_CENTER')) return role === 'CENTER';
  return role === (permission.startsWith('MY_CHILDREN') || permission.startsWith('MY_BOOKINGS') || permission === 'MY_MEMBERSHIPS_READ' ? 'USER' : 'TEACHER');
}

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string | null;
  emailVerified: boolean;
  phone: string | null;
  phoneVerified: boolean;
  hasPassword: boolean;
  /** A parent whose child a teacher added, and who has not signed up yet. They have no name until then. */
  invited: boolean;
  status: UserStatus;
  roles: RoleName[];
  permissions: Permission[];
  relation: 'MOTHER' | 'FATHER' | 'GUARDIAN' | null;
  /** The code of the grade a user studies in, if they study themselves. */
  grade: string | null;
  /** Only for center accounts. */
  managedCenterId: string | null;
  /** When a teacher sent their photo and ID to be checked. */
  reviewRequestedAt: string | null;
  rejectionReason: string | null;
  createdAt: string | null;
}

export interface TeacherFile {
  id: string;
  kind: 'PHOTO' | 'ID_FRONT' | 'ID_BACK' | 'CERTIFICATE';
  contentType: string;
  uploadedAt: string;
  checkedAt: string | null;
}

export interface TeacherProfile {
  about: string | null;
  yearsOfExperience: number | null;
  takingNewStudents: boolean;
  grades: string[];
  subjects: string[];
}

export type Place = 'CENTER' | 'STUDENT_HOME' | 'TEACHER_HOME' | 'OTHER';

export interface PlacesAndPrices {
  places: { place: Place; centers: CenterOption[]; address: string | null; maxDistanceKm: number | null }[];
  prices: { grade: string; place: Place; oneSession: number; severalSessions: number; term: number; fullYear: number }[];
}

/** On the map. Without `places` the teacher has no location yet. */
export interface TeacherLocation {
  id: string;
  fullName: string;
  status: UserStatus;
  takingNewStudents: boolean;
  subjects: string[];
  places: { place: Place; center: { id: string; name: string } | null; lat: number; lng: number; maxDistanceKm: number | null }[];
}

/** Which groups and sessions a list has: of everyone, of those who meet at my center, or my own as a teacher. */
export type ListScope = 'ALL' | 'MY_CENTER' | 'MINE';

/** Whose seasons a page shows. `ME` is the teacher who is signed in. `TEACHER_AT_MY_CENTER` is only for reading, what a teacher of my center has there. */
export type SeasonOwner = { kind: 'MY_CENTER' | 'ME' } | { kind: 'CENTER' | 'TEACHER' | 'TEACHER_AT_MY_CENTER'; id: string };

/** Dates are days, such as 2026-09-01. */
export interface Season {
  id: string;
  /** Whose season it is. Null when it belongs to a teacher. */
  center: { id: string; name: string } | null;
  startDate: string;
  endDate: string;
  /** Saved after its last day. */
  status: 'OPEN' | 'SAVED';
  groupCount: number;
  studentCount: number;
}

export interface Slot {
  id: string;
  day: 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';
  /** Null when it repeats every week. */
  date: string | null;
  /** Such as 17:00. */
  startTime: string;
  minutes: number;
}

/** Null while the slot is free. */
export interface SeasonSlot extends Slot {
  group: { id: string; name: string } | null;
}

/** Has either a day, for every week, or a date. */
export interface SaveSlot {
  day: Slot['day'] | null;
  date: string | null;
  startTime: string;
  minutes: number;
}

/** Of the sessions that have ended. */
export interface Progress {
  sessionCount: number;
  attendancePercent: number | null;
}

/** `groupProgress` is in the same order as `groups`. */
export interface SeasonDetails {
  season: Season;
  groups: TeachingGroup[];
  progress: Progress;
  groupProgress: { groupId: string; progress: Progress }[];
}

/** `studentProgress` is in the same order as `students`. */
export interface GroupDetails {
  group: TeachingGroup;
  students: GroupStudent[];
  progress: Progress;
  studentProgress: { kind: GroupStudent['kind']; id: string; attendedCount: number; sessionCount: number; quizAverage: number | null }[];
}

export interface TeachingGroup {
  id: string;
  teacher: { id: string; fullName: string };
  name: string;
  grade: string;
  place: Place;
  center: { id: string; name: string } | null;
  seats: number;
  studentCount: number;
  slots: Slot[];
  /** Null until the teacher sets prices for this grade and place. */
  price: PlacesAndPrices['prices'][number] | null;
}

export interface GroupStudent {
  kind: 'USER' | 'CHILD';
  id: string;
  fullName: string;
  paysFor: 'ONE_SESSION' | 'SEVERAL_SESSIONS' | 'TERM' | 'FULL_YEAR';
  paidInCash: boolean;
  pricePerSession: number | null;
}

/** A group that a student is in, with its teacher and season. */
export interface StudyGroup extends Pick<GroupStudent, 'paysFor' | 'paidInCash' | 'pricePerSession'> {
  teacher: TeacherOption;
  season: Pick<Season, 'id' | 'startDate' | 'endDate' | 'status'>;
  group: TeachingGroup;
}

export interface SaveGroup {
  name: string;
  grade: string;
  seats: number;
  /** All of them. Those left out are free again. */
  slotIds: string[];
  /** Only for a new group of a center. */
  teacherId?: string;
  /** Only for a group of a teacher. A center needs `centerId` too. */
  place?: Place;
  centerId?: string | null;
}

export type Attendance = 'PRESENT' | 'LATE' | 'ABSENT';
export type Behavior = 'GREAT' | 'GOOD' | 'NEEDS_CARE';
/** `MISSING`: a part of it is missing. */
export type HomeworkStatus = 'DONE' | 'MISSING' | 'NOT_DONE';

/** What a teacher writes about a lesson. Null until they do. */
export interface LessonReport {
  topic: string | null;
  homework: string | null;
  homeworkDue: string | null;
  reportSentAt: string | null;
}

/** What a teacher notes about one student in a lesson. */
export interface LessonNotes {
  /** Of the quiz, 0 to 10. */
  mark: number | null;
  behavior: Behavior | null;
  behaviorNote: string | null;
  /** Of the homework they had for this lesson. */
  homeworkStatus: HomeworkStatus | null;
  homeworkNote: string | null;
  /** For the parent. */
  parentNote: string | null;
}

/** One lesson of a group, which its teacher started. */
export interface TeachingSession extends LessonReport {
  id: string;
  seasonId: string;
  group: { id: string; name: string };
  grade: string;
  place: Place;
  center: { id: string; name: string } | null;
  /** The day and time it was planned for, such as 2026-09-01 and 17:00. */
  date: string;
  startTime: string;
  minutes: number;
  status: 'RUNNING' | 'ENDED';
  startedAt: string;
  endedAt: string | null;
  studentCount: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  quizTitle: string | null;
  quizAverage: number | null;
}

/** A group in a list of many teachers. */
export interface GroupOverview {
  group: TeachingGroup;
  season: Pick<Season, 'id' | 'startDate' | 'endDate' | 'status'>;
  /** Whose season it is. Null when it belongs to the teacher. */
  seasonCenter: { id: string; name: string } | null;
  progress: Progress;
}

/** A season to filter by. It belongs to either the center or the teacher. */
export interface SeasonOverview {
  season: Pick<Season, 'id' | 'startDate' | 'endDate' | 'status'>;
  center: { id: string; name: string } | null;
  teacher: { id: string; fullName: string } | null;
}

/** A session in a list of many teachers. */
export interface SessionOverview {
  session: TeachingSession;
  /** Null when it is mine. */
  teacher: { id: string; fullName: string } | null;
}

export interface SessionDetails {
  session: TeachingSession;
  students: SessionStudent[];
}

/** With the name and price of the day of the session. */
export interface SessionStudent extends Pick<GroupStudent, 'kind' | 'id' | 'fullName' | 'paysFor' | 'pricePerSession'>, LessonNotes {
  /** Null until the teacher takes attendance. */
  attendance: Attendance | null;
  note: string | null;
}

/** A session of one student. */
export interface StudentSession extends Pick<TeachingSession, 'id' | 'seasonId' | 'group' | 'date' | 'startTime' | 'minutes' | 'status'>, LessonReport, LessonNotes {
  teacher: TeacherOption;
  attendance: Attendance | null;
  note: string | null;
}

/** The counts are of all sessions, not only of this page. */
export interface AttendanceHistory {
  presentCount: number;
  lateCount: number;
  absentCount: number;
  quizAverage: number | null;
  sessions: Page<StudentSession>;
}

export interface Child {
  id: string;
  firstName: string;
  lastName: string;
  grade: string;
  /** Null for a child whom a teacher added, until the parent says. */
  schoolType: 'ARABIC' | 'LANGUAGES' | 'INTERNATIONAL' | 'AZHAR' | null;
  school: string | null;
}

export interface CenterOption {
  id: string;
  name: string;
  address: string | null;
  /** Null only for a center added before locations were required. */
  lat: number | null;
  lng: number | null;
  active: boolean;
  media: CenterMedia[];
}

export interface CenterMedia {
  id: string;
  kind: 'IMAGE' | 'VIDEO';
  contentType: string;
  sizeBytes: number;
}

export interface TeacherOption {
  id: string;
  fullName: string;
  subjects: string[];
}

/** The teachers and centers a user or child learns with. */
export interface Memberships {
  teachers: TeacherOption[];
  centers: CenterOption[];
}

export interface Student {
  kind: 'USER' | 'CHILD';
  id: string;
  fullName: string;
  grade: string | null;
  /** The user who manages this child. Null for someone who only comes for a group. */
  managedBy: string | null;
}

/** A student as their center sees them. */
export interface CenterStudent extends Student {
  schoolType: Child['schoolType'];
  school: string | null;
  relation: User['relation'];
  /** Only those who also teach at this center. */
  teachers: TeacherOption[];
  /** False for someone who only comes for a group that meets at the center. */
  ownStudent: boolean;
}

/** A teacher as their center sees them. */
export interface CenterTeacher {
  id: string;
  fullName: string;
  profile: TeacherProfile;
  prices: PlacesAndPrices['prices'];
}

export interface Center extends CenterOption {
  teacherCount: number;
  studentCount: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export type UpdateCenter = Partial<{ name: string; address: string; lat: number; lng: number }>;

export interface ChildDetails extends Child {
  createdAt: string | null;
  updatedAt: string | null;
  user: Pick<User, 'id' | 'fullName' | 'email' | 'phone' | 'relation' | 'status' | 'invited'>;
}

export interface ChildFilter extends ListFilter {
  grade: string;
}

/** A user with children. A teacher gets the phone number but not the email, and a center neither. */
export interface Parent {
  id: string;
  /** Null until they sign up, and until they fill in a child whom this teacher added. */
  fullName: string | null;
  relation: User['relation'];
  phone: string | null;
  email: string | null;
  status: User['status'] | null;
  invited: boolean | null;
  /** Of a teacher or center, only those who learn there. */
  children: { id: string; fullName: string; grade: string }[];
}

export const APPS = ['USER', 'TEACHER'] as const;
/** `USER` is the app of the parents. */
export type MobileApp = (typeof APPS)[number];
export const PLATFORMS = ['ANDROID', 'IOS'] as const;

/** Anything older than the minimum has to update, and anything older than the latest is asked to. */
export interface AppVersion {
  id: string;
  app: MobileApp;
  platform: (typeof PLATFORMS)[number];
  minimumVersion: string;
  latestVersion: string;
  storeUrl: string | null;
}

/** A switch or short text that changes without a new version of anything. */
export interface AppSetting {
  id: string;
  name: string;
  enabled: boolean;
  value: string | null;
  description: string | null;
  /** The apps get it, so everyone can read it. */
  forApps: boolean;
}

/** Lists that admins manage. The names are also the API paths. */
export type CatalogKind = 'grades' | 'subjects';

export interface CatalogEntry {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  sortOrder: number;
  active: boolean;
}

/** What people choose from. Those switched off are only for showing what someone already has. */
export interface CatalogOption {
  code: string;
  name: string;
  active: boolean;
}

export type CreateCatalogEntry = Pick<CatalogEntry, 'code' | 'nameEn' | 'nameAr' | 'sortOrder'>;
export type UpdateCatalogEntry = Partial<Omit<CatalogEntry, 'id' | 'code'>>;

export interface Role {
  id: string;
  name: RoleName;
  permissions: Permission[];
}

export type AuditedKind = 'USER' | 'CHILD' | 'CENTER' | 'GRADE' | 'SUBJECT' | 'ROLE' | 'APP_VERSION' | 'APP_SETTING';

/** Without a person, nobody was signed in or it is from before this was recorded. */
export interface Audit {
  createdAt: string | null;
  createdBy: Pick<User, 'id' | 'fullName'> | null;
  updatedAt: string | null;
  updatedBy: Pick<User, 'id' | 'fullName'> | null;
}

/** Lists have what was added and removed. Other fields have the value before and after, and a password has neither. */
export interface AuditChange {
  field: string;
  from: string | null;
  to: string | null;
  added: string[];
  removed: string[];
}

export interface AuditLogEntry {
  /** The only id that is a number. */
  id: number;
  action: 'CREATED' | 'UPDATED' | 'DELETED' | 'RESTORED';
  at: string;
  /** Null when nobody was signed in, such as someone who registered. */
  by: Pick<User, 'id' | 'fullName'> | null;
  changes: AuditChange[];
}

/** What can be restored. Every kind needs a tab and a hint in i18n. */
export const DELETED_KINDS = ['CHILD', 'SEASON', 'GROUP', 'CENTER', 'GRADE', 'SUBJECT'] as const;
export type DeletedKind = (typeof DELETED_KINDS)[number];

export interface DeletedRecord {
  id: string;
  /** Null for a season. */
  name: string | null;
  /** Who manages the child, or the teacher of the season or group. */
  owner: Pick<User, 'id' | 'fullName'> | null;
  /** Only for seasons and groups. */
  startDate: string | null;
  endDate: string | null;
  deletedAt: string;
  deletedBy: Pick<User, 'id' | 'fullName'> | null;
}

export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface AuthResponse {
  user: User;
  tokens: { accessToken: string; refreshToken: string; expiresInSeconds: number } | null;
}

export interface CreateUser {
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  password: string;
  roles: RoleName[];
}

/** Fields left out are not changed. */
export type UpdateUser = Partial<Record<'firstName' | 'lastName' | 'email' | 'phone', string>>;

export interface ListFilter {
  search: string;
  /** A field, optionally followed by ",desc". Empty for the usual order. */
  sort: string;
  page: number;
  /** 20 when left out. */
  size?: number;
}

export interface UserFilter extends ListFilter {
  role: string;
  status: string;
  awaitingReview: boolean;
}

export interface GroupFilter extends ListFilter {
  seasonId: string;
  grade: string;
  /** Of the season. */
  status: string;
}

export interface SessionFilter extends Omit<ListFilter, 'sort'> {
  seasonId: string;
  grade: string;
  status: string;
  /** The first and last day. */
  from: string;
  to: string;
}

/** Of one teacher, where the search is for a group. */
export type TeacherSessionFilter = Pick<SessionFilter, 'search' | 'grade' | 'from' | 'to' | 'page'>;

export interface CatalogFilter extends ListFilter {
  active: string;
}

/** Admins and super admins can only be managed by a super admin. */
export const isPrivileged = (roles: readonly RoleName[]) => roles.includes('ADMIN') || roles.includes('SUPER_ADMIN');

/** How a one-time code reaches someone. */
export const OTP_CHANNELS = ['WHATSAPP', 'SMS', 'EMAIL'] as const;
export type OtpChannel = (typeof OTP_CHANNELS)[number];

/** The companies that can send a code. */
export const OTP_PROVIDERS = ['WHATSAPP_CLOUD', 'SMS_MISR', 'TWILIO', 'SMTP'] as const;
export type OtpProvider = (typeof OTP_PROVIDERS)[number];

/** The server lists every provider it knows, so none is added or deleted here. */
export interface CodeProvider {
  id: string;
  type: OtpProvider;
  active: boolean;
  /** False while its details are missing. It cannot be turned on then. */
  ready: boolean;
  fields: { name: string; secret: boolean; required: boolean }[];
  /** Without the secrets. */
  settings: Record<string, string>;
  lastSentAt: string | null;
  lastFailedAt: string | null;
  lastError: string | null;
}

/** Channels and providers are in the order in which they are tried. */
export interface CodeSettings {
  /** For development: every code is the same and nothing is sent. */
  fixedCode: boolean;
  channels: { channel: OtpChannel; active: boolean; usesServerSettings: boolean; providers: CodeProvider[] }[];
}

/** The plans of teachers, from the smallest to the biggest. */
export const PLANS = ['FREE', 'START', 'PLUS', 'PRO', 'MAX'] as const;
export type PlanCode = (typeof PLANS)[number];
export type PlanPeriod = 'MONTH' | 'SEASON';

/** Prices are in EGP. */
export interface Plan {
  code: PlanCode;
  /** Null when there is no limit. */
  maxStudents: number | null;
  monthlyPrice: number;
  seasonPrice: number;
}

export interface PlanSettings {
  /** While it is false, every teacher can do everything, whatever their plan. */
  limitsOn: boolean;
  plans: Plan[];
}

export interface TeacherPlan {
  limitsOn: boolean;
  plan: Plan;
  /** This and the two below are null on the free plan. */
  period: PlanPeriod | null;
  startDate: string | null;
  endDate: string | null;
  /** Null when an admin gave it. */
  store: StoreType | null;
  /** The store takes the next month by itself. */
  renews: boolean;
  studentCount: number;
  studentsLeft: number | null;
  mustChooseGroups: boolean;
  /** Only during the days to renew. Everything but adding students still works then. */
  ended: { plan: PlanCode; endDate: string; renewUntil: string } | null;
  /** Those that are `FINISHING` only have the sessions that are paid, until `paidUntil`. */
  groups: { id: string; name: string; studentCount: number; status: 'OPEN' | 'FINISHING' | 'READ_ONLY'; paidUntil: string | null }[];
}

export interface TeacherPlanDetails {
  current: TeacherPlan;
  /** The latest first, also the current one. */
  history: { id: string; plan: PlanCode; period: PlanPeriod; price: number; startDate: string; endDate: string; stoppedAt: string | null; givenBy: { id: string; fullName: string } | null; store: StoreType | null; cash: { amount: number; receivedAt: string } | null }[];
  /** The last plan again. Null while there is a plan, or without one before. `endDate` is null when there is no season for it. */
  renewal: { plan: PlanCode; period: PlanPeriod; endedOn: string; price: number; endDate: string | null } | null;
}

/** Where teachers buy plans. */
export const STORES = ['GOOGLE_PLAY', 'APP_STORE'] as const;
export type StoreType = (typeof STORES)[number];

export interface StoreAccount {
  type: StoreType;
  active: boolean;
  /** False while its details are missing. It cannot be turned on then. */
  ready: boolean;
  /** Whether purchases without real money count. */
  allowsTests: boolean;
  fields: { name: string; secret: boolean; required: boolean; isFile: boolean }[];
  /** Without the secrets. */
  settings: Record<string, string>;
  /** To enter at the store. Null while the server does not know its own address. */
  notificationUrl: string | null;
  lastUsedAt: string | null;
  lastFailedAt: string | null;
  lastError: string | null;
}

export interface StoreSettings {
  stores: StoreAccount[];
  /** What has to be made in each store. */
  products: { id: string; plan: PlanCode; period: PlanPeriod; from: PlanCode | null; price: number }[];
}

export const STORE_PURCHASE_STATUSES = ['WAITING', 'PAID', 'ENDED', 'REFUNDED', 'FAILED'] as const;

/** What a teacher bought in a store. */
export interface StorePurchase {
  id: string;
  teacher: PersonOption;
  store: StoreType;
  plan: PlanCode;
  period: PlanPeriod;
  status: (typeof STORE_PURCHASE_STATUSES)[number];
  renews: boolean;
  /** Only for a month. */
  expiresAt: string | null;
  isTest: boolean;
  /** It was paid, but the plan could not be started or changed. */
  needsReview: boolean;
  /** The latest first. `amount` is null when the store does not tell. */
  payments: { id: string; amount: number | null; currency: string | null; paidAt: string; orderId: string; refundedAt: string | null }[];
}

export type PaymentMethod = 'CARD' | 'WALLET' | 'STORE';
/** The companies that can take payments. */
export const PAYMENT_GATEWAYS = ['PAYMOB'] as const;
export type PaymentGatewayType = (typeof PAYMENT_GATEWAYS)[number];

/** The server lists every gateway it knows, so none is added or deleted here. */
export interface PaymentGateway {
  id: string;
  type: PaymentGatewayType;
  active: boolean;
  /** False while its details are missing. It cannot be turned on then. */
  ready: boolean;
  /** Its keys are for testing, so no real money is paid. */
  testMode: boolean;
  methods: PaymentMethod[];
  fields: { name: string; secret: boolean; required: boolean }[];
  /** Without the secrets. */
  settings: Record<string, string>;
  lastUsedAt: string | null;
  lastFailedAt: string | null;
  lastError: string | null;
}

export interface PaymentSettings {
  /** False while the server does not know its own address, so nobody can pay. */
  canReceive: boolean;
  /** In the order in which they are tried. */
  gateways: PaymentGateway[];
}

export const BOOKING_STATUSES = ['WAITING', 'OFFERED', 'ACCEPTED', 'CONFIRMED', 'FINISHED', 'ENDED', 'DECLINED', 'CANCELLED', 'NOT_ANSWERED', 'NOT_PAID'] as const;
export const PAYMENT_STATUSES = ['DUE', 'LATE', 'PAID', 'NO_CHARGE', 'CANCELLED'] as const;
export const REFUND_STATUSES = ['TO_REFUND', 'REFUNDED', 'NOT_RECEIVED'] as const;
export const ONLINE_PAYMENT_STATUSES = ['PENDING', 'PAID', 'FAILED', 'EXPIRED'] as const;
export const PAYOUT_STATUSES = ['CHECKING', 'CHECKED', 'REJECTED'] as const;
export const SUBSCRIPTION_STATES = ['ACTIVE', 'ENDING', 'ENDED', 'EXPIRED', 'FREE'] as const;

export interface PersonOption {
  id: string;
  fullName: string;
}

/** Amounts are in EGP. */
export interface Booking {
  id: string;
  status: (typeof BOOKING_STATUSES)[number];
  teacher: PersonOption;
  /** Who pays: the same person as the student when that is a USER. */
  parent: PersonOption;
  student: PersonOption & { kind: Student['kind']; grade: string | null };
  /** Null while the teacher has not chosen one. */
  group: { id: string; name: string } | null;
  place: TeachingGroup['place'];
  slots: Slot[];
  length: GroupStudent['paysFor'];
  sessions: number;
  price: number;
  total: number;
  note: string | null;
  createdAt: string;
  answerBy: string;
  declineReason: string | null;
  message: string | null;
  firstDate: string | null;
  lastDate: string | null;
  paid: number;
  notPaid: number;
  late: boolean;
  payWith: 'CASH' | 'ONLINE';
  /** Until when the first payment must be made online, or the seat is free again. */
  payBy: string | null;
  seasonId: string;
}

export interface Payment {
  id: string;
  bookingId: string;
  teacher: PersonOption;
  parent: PersonOption;
  student: PersonOption;
  group: { id: string; name: string } | null;
  number: number;
  sessions: number;
  /** Taken off, because the student missed them before. */
  missed: number;
  amount: number;
  firstDate: string;
  lastDate: string;
  dueDate: string;
  /** After it the teacher can give the seat of a late payment away. */
  seatKeptUntil: string;
  status: (typeof PAYMENT_STATUSES)[number];
  method: 'CASH' | 'ONLINE';
  paidAt: string | null;
  markedBy: PersonOption | null;
  /** Only when it was paid online. */
  online: { way: PaymentMethod; cardEnding: string | null; receiptNumber: string | null } | null;
}

export interface Refund {
  id: string;
  bookingId: string;
  teacher: PersonOption;
  parent: PersonOption;
  student: PersonOption;
  sessions: number;
  amount: number;
  status: (typeof REFUND_STATUSES)[number];
  method: 'CASH' | 'TRANSFER' | null;
  createdAt: string;
  refundedAt: string | null;
}

/** One time that a parent went to the page of a payment gateway. */
export interface OnlinePayment {
  payment: {
    id: string;
    paymentId: string;
    bookingId: string;
    way: PaymentMethod;
    amount: number;
    status: (typeof ONLINE_PAYMENT_STATUSES)[number];
    expiresAt: string;
    paidAt: string | null;
    cardEnding: string | null;
    receiptNumber: string | null;
    /** The money came too late or twice, so it has to go back. */
    needsReview: boolean;
  };
  teacher: PersonOption;
  parent: PersonOption;
  student: PersonOption;
  gateway: PaymentGatewayType | null;
}

/** Where a teacher gets the money that parents pay online. */
export interface PayoutAccount {
  teacher: PersonOption;
  account: {
    kind: 'WALLET' | 'BANK';
    ending: string;
    holderName: string;
    status: (typeof PAYOUT_STATUSES)[number];
    rejectReason: string | null;
    sentAt: string;
    checkedAt: string | null;
  };
  /** The number that the payment gateway gave to the teacher. */
  merchantId: string | null;
}

export interface PayoutAccountDetails extends PayoutAccount {
  phone: string | null;
  /** Null when it cannot be read any more. */
  number: string | null;
}

export const DECLINE_REASONS = ['FULL', 'TOO_FAR', 'OTHER_GRADE', 'NO_NEW_STUDENTS', 'OTHER'] as const;

export interface BookingDetails {
  booking: Booking;
  payments: Payment[];
  refunds: Refund[];
  unusedSessions: number;
}

export interface Money {
  received: number;
  notPaid: number;
  upcoming: number;
  toRefund: number;
  refunded: number;
}

/** What is empty is left out. */
export interface MoneyFilter {
  search?: string;
  teacherId?: string;
  userId?: string;
  status?: string;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
}

export interface Subscription {
  teacher: PersonOption;
  plan: PlanCode;
  state: (typeof SUBSCRIPTION_STATES)[number];
  period: PlanPeriod | null;
  endDate: string | null;
  price: number | null;
  /** In the 7 days to renew. */
  ended: { plan: PlanCode; period: PlanPeriod; endDate: string; renewUntil: string } | null;
  /** After them. */
  expired: { plan: PlanCode; period: PlanPeriod; endDate: string } | null;
  studentCount: number;
  maxStudents: number | null;
  store: StoreType | null;
  /** The store takes the next month by itself. */
  renews: boolean;
}
