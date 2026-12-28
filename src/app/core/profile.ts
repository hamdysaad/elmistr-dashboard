import { UpdateUser, User } from './models';

/** Only what was edited, so saving a name does not touch the email or phone. */
export function changedFields(user: User, form: { fullName: string; email: string; phone: string }): UpdateUser {
  const changes: UpdateUser = {};
  for (const field of ['fullName', 'email', 'phone'] as const) {
    const value = form[field].trim();
    if (value !== (user[field] ?? '')) changes[field] = value;
  }
  return changes;
}
