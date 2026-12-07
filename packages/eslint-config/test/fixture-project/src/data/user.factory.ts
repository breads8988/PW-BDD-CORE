import type { UserRole } from '../api/users.api';

export function buildUser(name: string, role: UserRole = 'member'): { name: string; role: UserRole } {
  return { name, role };
}
