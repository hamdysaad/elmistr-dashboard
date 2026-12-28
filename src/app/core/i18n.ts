import { Injectable, computed, effect, signal } from '@angular/core';

const en = {
  appName: 'Elmistr admin',
  signIn: 'Sign in',
  identifier: 'Email or phone number',
  password: 'Password',
  signOut: 'Sign out',
  noAccess: 'This account cannot use the admin panel',
  users: 'Users',
  pendingApproval: 'Waiting for approval',
  rolesAndPermissions: 'Roles and permissions',
  myAccount: 'My account',
  search: 'Search by name, email or phone',
  allRoles: 'All roles',
  all: 'All',
  menu: 'Menu',
  addUser: 'Add user',
  editUser: 'Edit user',
  name: 'Full name',
  email: 'Email',
  phone: 'Phone number',
  roles: 'Roles',
  status: 'Status',
  joined: 'Joined',
  you: 'You',
  edit: 'Edit',
  approve: 'Approve',
  suspend: 'Suspend',
  reactivate: 'Reactivate',
  suspendQuestion: 'Suspend this user?',
  suspendExplain: 'They will be signed out immediately and cannot sign in until you reactivate them.',
  save: 'Save',
  cancel: 'Cancel',
  saved: 'Saved',
  retry: 'Try again',
  loading: 'Loading…',
  noUsers: 'No users match',
  noUsersHint: 'Try another search, or clear the filters.',
  clearFilters: 'Clear filters',
  previous: 'Previous',
  next: 'Next',
  page: 'Page',
  of: 'of',
  networkError: 'The server cannot be reached. Check that it is running, then try again.',
  emailOrPhone: 'Enter an email, a phone number, or both.',
  chooseRole: 'Choose at least one role',
  passwordHint: 'At least 8 characters. Share it with the user privately.',
  permission: 'Permission',
  permissionsHint: 'Changes apply immediately to everyone with the role. A super admin always has every permission.',
  readOnly: 'You can view permissions but not change them.',
  profile: 'Profile',
  changePassword: 'Change password',
  setPassword: 'Set a password',
  currentPassword: 'Current password',
  newPassword: 'New password',
  passwordNote: 'You will be signed out on all devices and need to sign in again.',
  passwordChanged: 'Password changed. Sign in with the new one.',
  forgotPassword: 'Forgot password?',
  forgotTitle: 'Reset your password',
  forgotHint: 'We will send a code by WhatsApp to the phone number on your account.',
  sendCode: 'Send code',
  resetCode: 'Code from WhatsApp',
  continue: 'Continue',
  newCode: 'Get a new code',
  chooseNewPassword: 'Choose a new password',
  newPasswordHint: 'At least 8 characters. You will be signed out on all devices.',
  backToSignIn: 'Back to sign in',
  'role.SUPER_ADMIN': 'Super admin',
  'role.ADMIN': 'Admin',
  'role.TEACHER': 'Teacher',
  'role.PARENT': 'Parent',
  'role.STUDENT': 'Student',
  'status.ACTIVE': 'Active',
  'status.PENDING_APPROVAL': 'Waiting for approval',
  'status.SUSPENDED': 'Suspended',
  'permission.USER_READ': 'View users',
  'permission.USER_CREATE': 'Add users',
  'permission.USER_UPDATE': 'Edit user details',
  'permission.USER_STATUS_UPDATE': 'Approve and suspend users',
  'permission.USER_ROLE_ASSIGN': 'Change user roles',
  'permission.ROLE_READ': 'View roles and permissions',
  'permission.ROLE_UPDATE': 'Change role permissions',
};

export type TextKey = keyof typeof en;
export type Language = 'en' | 'ar';

/** The type makes a missing translation a build error. */
const ar: Record<TextKey, string> = {
  appName: 'إدارة المستر',
  signIn: 'تسجيل الدخول',
  identifier: 'البريد الإلكتروني أو رقم الهاتف',
  password: 'كلمة المرور',
  signOut: 'تسجيل الخروج',
  noAccess: 'لا يمكن لهذا الحساب استخدام لوحة الإدارة',
  users: 'المستخدمون',
  pendingApproval: 'في انتظار الموافقة',
  rolesAndPermissions: 'الأدوار والصلاحيات',
  myAccount: 'حسابي',
  search: 'ابحث بالاسم أو البريد أو الهاتف',
  allRoles: 'كل الأدوار',
  all: 'الكل',
  menu: 'القائمة',
  addUser: 'إضافة مستخدم',
  editUser: 'تعديل المستخدم',
  name: 'الاسم الكامل',
  email: 'البريد الإلكتروني',
  phone: 'رقم الهاتف',
  roles: 'الأدوار',
  status: 'الحالة',
  joined: 'تاريخ الانضمام',
  you: 'أنت',
  edit: 'تعديل',
  approve: 'موافقة',
  suspend: 'إيقاف',
  reactivate: 'إعادة تفعيل',
  suspendQuestion: 'هل تريد إيقاف هذا المستخدم؟',
  suspendExplain: 'سيتم تسجيل خروجه فورًا، ولن يتمكن من الدخول حتى تعيد تفعيله.',
  save: 'حفظ',
  cancel: 'إلغاء',
  saved: 'تم الحفظ',
  retry: 'حاول مرة أخرى',
  loading: 'جارٍ التحميل…',
  noUsers: 'لا يوجد مستخدمون مطابقون',
  noUsersHint: 'جرّب بحثًا آخر أو امسح عوامل التصفية.',
  clearFilters: 'مسح التصفية',
  previous: 'السابق',
  next: 'التالي',
  page: 'صفحة',
  of: 'من',
  networkError: 'تعذر الوصول إلى الخادم. تأكد من أنه يعمل ثم حاول مرة أخرى.',
  emailOrPhone: 'أدخل البريد الإلكتروني أو رقم الهاتف أو كليهما.',
  chooseRole: 'اختر دورًا واحدًا على الأقل',
  passwordHint: '8 أحرف على الأقل. أرسلها إلى المستخدم بشكل خاص.',
  permission: 'الصلاحية',
  permissionsHint: 'تُطبق التغييرات فورًا على كل من لديه الدور. المشرف العام لديه دائمًا كل الصلاحيات.',
  readOnly: 'يمكنك عرض الصلاحيات دون تغييرها.',
  profile: 'الملف الشخصي',
  changePassword: 'تغيير كلمة المرور',
  setPassword: 'تعيين كلمة مرور',
  currentPassword: 'كلمة المرور الحالية',
  newPassword: 'كلمة المرور الجديدة',
  passwordNote: 'سيتم تسجيل خروجك من كل الأجهزة، وعليك تسجيل الدخول مرة أخرى.',
  passwordChanged: 'تم تغيير كلمة المرور. سجل الدخول بالكلمة الجديدة.',
  forgotPassword: 'نسيت كلمة المرور؟',
  forgotTitle: 'إعادة تعيين كلمة المرور',
  forgotHint: 'سنرسل رمزًا عبر واتساب إلى رقم الهاتف المسجل في حسابك.',
  sendCode: 'إرسال الرمز',
  resetCode: 'الرمز المرسل عبر واتساب',
  continue: 'متابعة',
  newCode: 'طلب رمز جديد',
  chooseNewPassword: 'اختر كلمة مرور جديدة',
  newPasswordHint: '8 أحرف على الأقل. سيتم تسجيل خروجك من كل الأجهزة.',
  backToSignIn: 'العودة إلى تسجيل الدخول',
  'role.SUPER_ADMIN': 'مشرف عام',
  'role.ADMIN': 'مشرف',
  'role.TEACHER': 'معلم',
  'role.PARENT': 'ولي أمر',
  'role.STUDENT': 'طالب',
  'status.ACTIVE': 'نشط',
  'status.PENDING_APPROVAL': 'في انتظار الموافقة',
  'status.SUSPENDED': 'موقوف',
  'permission.USER_READ': 'عرض المستخدمين',
  'permission.USER_CREATE': 'إضافة مستخدمين',
  'permission.USER_UPDATE': 'تعديل بيانات المستخدمين',
  'permission.USER_STATUS_UPDATE': 'الموافقة على المستخدمين وإيقافهم',
  'permission.USER_ROLE_ASSIGN': 'تغيير أدوار المستخدمين',
  'permission.ROLE_READ': 'عرض الأدوار والصلاحيات',
  'permission.ROLE_UPDATE': 'تغيير صلاحيات الأدوار',
};

const STORAGE_KEY = 'elmistr.language';

@Injectable({ providedIn: 'root' })
export class I18n {
  readonly language = signal<Language>(this.initial());
  private readonly texts = computed(() => (this.language() === 'ar' ? ar : en));

  constructor() {
    effect(() => {
      const language = this.language();
      document.documentElement.lang = language;
      document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
      const bootstrap = document.querySelector<HTMLLinkElement>('#bootstrap');
      const stylesheet = language === 'ar' ? 'bootstrap-rtl.css' : 'bootstrap.css';
      if (bootstrap && bootstrap.getAttribute('href') !== stylesheet) bootstrap.setAttribute('href', stylesheet);
      document.title = this.t('appName');
      localStorage.setItem(STORAGE_KEY, language);
    });
  }

  t(key: TextKey): string {
    return this.texts()[key];
  }

  toggle(): void {
    this.language.update((current) => (current === 'ar' ? 'en' : 'ar'));
  }

  date(value: string | null): string {
    if (!value) return '';
    const locale = this.language() === 'ar' ? 'ar-EG' : 'en-GB';
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(value));
  }

  private initial(): Language {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') return saved;
    return navigator.language.startsWith('ar') ? 'ar' : 'en';
  }
}
