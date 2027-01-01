import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { Auth, requires, signedIn, signedOut } from './core/auth';
import type { RolesPage } from './pages/roles';

export const routes: Routes = [
  { path: 'login', canActivate: [signedOut], loadComponent: () => import('./pages/login').then((m) => m.LoginPage) },
  { path: 'forgot-password', canActivate: [signedOut], loadComponent: () => import('./pages/forgot-password').then((m) => m.ForgotPasswordPage) },
  // For everyone: where a payment gateway sends the browser of whoever paid.
  { path: 'payment-done', loadComponent: () => import('./pages/payment-done').then((m) => m.PaymentDonePage) },
  {
    path: '',
    canActivate: [signedIn],
    loadComponent: () => import('./pages/shell').then((m) => m.Shell),
    children: [
      { path: 'users', canActivate: [requires('USER_READ')], loadComponent: () => import('./pages/users').then((m) => m.UsersPage) },
      { path: 'users/:id', canActivate: [requires('USER_READ')], loadComponent: () => import('./pages/user').then((m) => m.UserPage) },
      { path: 'teachers-map', canActivate: [requires('USER_READ')], loadComponent: () => import('./pages/teachers-map').then((m) => m.TeachersMapPage) },
      { path: 'children', canActivate: [requires('CHILD_READ')], loadComponent: () => import('./pages/children').then((m) => m.ChildrenPage) },
      { path: 'children/:id', canActivate: [requires('CHILD_READ')], loadComponent: () => import('./pages/child').then((m) => m.ChildPage) },
      { path: 'parents', canActivate: [requires('CHILD_READ')], loadComponent: () => import('./pages/parents').then((m) => m.ParentsPage) },
      { path: 'centers', canActivate: [requires('CENTER_READ')], loadComponent: () => import('./pages/centers').then((m) => m.CentersPage) },
      { path: 'centers/:id', canActivate: [requires('CENTER_READ')], loadComponent: () => import('./pages/center').then((m) => m.CenterPage) },
      { path: 'groups', canActivate: [requires('USER_READ')], loadComponent: () => import('./pages/groups').then((m) => m.GroupsPage) },
      { path: 'sessions', canActivate: [requires('USER_READ')], loadComponent: () => import('./pages/sessions').then((m) => m.SessionsPage) },
      { path: 'bookings', canActivate: [requires('BOOKING_READ')], loadComponent: () => import('./pages/bookings').then((m) => m.BookingsPage) },
      { path: 'payments', canActivate: [requires('BOOKING_READ')], loadComponent: () => import('./pages/payments').then((m) => m.PaymentsPage) },
      { path: 'online-payments', canActivate: [requires('BOOKING_READ')], loadComponent: () => import('./pages/online-payments').then((m) => m.OnlinePaymentsPage) },
      { path: 'payout-accounts', canActivate: [requires('PAYOUT_ACCOUNT_READ')], loadComponent: () => import('./pages/payout-accounts').then((m) => m.PayoutAccountsPage) },
      { path: 'store-purchases', canActivate: [requires('PLAN_READ')], loadComponent: () => import('./pages/store-purchases').then((m) => m.StorePurchasesPage) },
      { path: 'subscriptions', canActivate: [requires('PLAN_READ')], loadComponent: () => import('./pages/subscriptions').then((m) => m.SubscriptionsPage) },
      { path: 'grades', canActivate: [requires('GRADE_READ')], data: { kind: 'grades' }, loadComponent: () => import('./pages/catalog').then((m) => m.CatalogPage) },
      { path: 'subjects', canActivate: [requires('SUBJECT_READ')], data: { kind: 'subjects' }, loadComponent: () => import('./pages/catalog').then((m) => m.CatalogPage) },
      { path: 'roles', canActivate: [requires('ROLE_READ')], canDeactivate: [(page: RolesPage) => page.mayLeave()], loadComponent: () => import('./pages/roles').then((m) => m.RolesPage) },
      { path: 'deleted', canActivate: [requires('RECORD_RESTORE')], loadComponent: () => import('./pages/deleted').then((m) => m.DeletedPage) },
      { path: 'settings', pathMatch: 'full', redirectTo: 'settings/otp' },
      { path: 'settings/otp', canActivate: [requires('CODE_PROVIDER_READ')], loadComponent: () => import('./pages/otp-settings').then((m) => m.OtpSettingsPage) },
      { path: 'settings/plans', canActivate: [requires('PLAN_READ')], loadComponent: () => import('./pages/plan-settings').then((m) => m.PlanSettingsPage) },
      { path: 'settings/payments', canActivate: [requires('PAYMENT_GATEWAY_READ')], loadComponent: () => import('./pages/payment-settings').then((m) => m.PaymentSettingsPage) },
      { path: 'settings/apps', canActivate: [requires('APP_CONFIG_READ')], loadComponent: () => import('./pages/app-config-settings').then((m) => m.AppConfigSettingsPage) },
      { path: 'my-center', canActivate: [requires('MY_CENTER_READ')], loadComponent: () => import('./pages/my-center').then((m) => m.MyCenterPage) },
      { path: 'my-seasons', canActivate: [requires('MY_CENTER_READ')], loadComponent: () => import('./pages/my-seasons').then((m) => m.MySeasonsPage) },
      { path: 'my-groups', canActivate: [requires('MY_CENTER_READ')], data: { atMyCenter: true }, loadComponent: () => import('./pages/groups').then((m) => m.GroupsPage) },
      { path: 'my-sessions', canActivate: [requires('MY_CENTER_READ')], data: { atMyCenter: true }, loadComponent: () => import('./pages/sessions').then((m) => m.SessionsPage) },
      { path: 'my-teachers', canActivate: [requires('MY_CENTER_READ')], loadComponent: () => import('./pages/my-teachers').then((m) => m.MyTeachersPage) },
      { path: 'my-teachers/:id', canActivate: [requires('MY_CENTER_READ')], loadComponent: () => import('./pages/my-teacher').then((m) => m.MyTeacherPage) },
      { path: 'my-students/:kind/:id', canActivate: [requires('MY_STUDENTS_READ')], loadComponent: () => import('./pages/my-student').then((m) => m.MyStudentPage) },
      { path: 'my-parents', canActivate: [requires('MY_STUDENTS_READ')], data: { own: true }, loadComponent: () => import('./pages/parents').then((m) => m.ParentsPage) },
      { path: 'my-students', canActivate: [requires('MY_STUDENTS_READ')], loadComponent: () => import('./pages/my-students').then((m) => m.MyStudentsPage) },
      { path: 'account', loadComponent: () => import('./pages/account').then((m) => m.AccountPage) },
      { path: '**', redirectTo: () => inject(Auth).homeUrl() },
    ],
  },
];
