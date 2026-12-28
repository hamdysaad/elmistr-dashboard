import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { I18n } from './i18n';
import { CreateUser, Page, Permission, Role, RoleName, UpdateUser, User, UserFilter, UserStatus } from './models';

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  users(filter: UserFilter): Observable<Page<User>> {
    const params: Record<string, string | number> = { page: filter.page, size: 20 };
    if (filter.search) params['search'] = filter.search;
    if (filter.role) params['role'] = filter.role;
    if (filter.status) params['status'] = filter.status;
    return this.http.get<Page<User>>('/api/users', { params });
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
