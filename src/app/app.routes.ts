import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { Auth, requires, signedIn, signedOut } from './core/auth';

export const routes: Routes = [
  { path: 'login', canActivate: [signedOut], loadComponent: () => import('./pages/login').then((m) => m.LoginPage) },
  { path: 'forgot-password', canActivate: [signedOut], loadComponent: () => import('./pages/forgot-password').then((m) => m.ForgotPasswordPage) },
  {
    path: '',
    canActivate: [signedIn],
    loadComponent: () => import('./pages/shell').then((m) => m.Shell),
    children: [
      { path: 'users', canActivate: [requires('USER_READ')], loadComponent: () => import('./pages/users').then((m) => m.UsersPage) },
      { path: 'roles', canActivate: [requires('ROLE_READ')], loadComponent: () => import('./pages/roles').then((m) => m.RolesPage) },
      { path: 'account', loadComponent: () => import('./pages/account').then((m) => m.AccountPage) },
      { path: '**', redirectTo: () => inject(Auth).homeUrl() },
    ],
  },
];
