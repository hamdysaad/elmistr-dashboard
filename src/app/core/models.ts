export const ROLES = ['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'PARENT', 'STUDENT'] as const;
export type RoleName = (typeof ROLES)[number];

export const STATUSES = ['ACTIVE', 'PENDING_APPROVAL', 'SUSPENDED'] as const;
export type UserStatus = (typeof STATUSES)[number];

export const PERMISSIONS = [
  'USER_READ', 'USER_CREATE', 'USER_UPDATE', 'USER_STATUS_UPDATE', 'USER_ROLE_ASSIGN', 'ROLE_READ', 'ROLE_UPDATE',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export interface User {
  id: number;
  fullName: string;
  email: string | null;
  emailVerified: boolean;
  phone: string | null;
  phoneVerified: boolean;
  hasPassword: boolean;
  status: UserStatus;
  roles: RoleName[];
  permissions: Permission[];
  createdAt: string | null;
}

export interface Role {
  name: RoleName;
  permissions: Permission[];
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
  fullName: string;
  email: string | null;
  phone: string | null;
  password: string;
  roles: RoleName[];
}

/** Fields left out are not changed. */
export type UpdateUser = Partial<Record<'fullName' | 'email' | 'phone', string>>;

export interface UserFilter {
  search: string;
  role: string;
  status: string;
  page: number;
}

/** Admins and super admins can only be managed by a super admin. */
export const isPrivileged = (roles: readonly RoleName[]) => roles.includes('ADMIN') || roles.includes('SUPER_ADMIN');
