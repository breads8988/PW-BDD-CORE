import type { UserRole } from '../api/schemas';

export function buildUser(name: string, role: UserRole = 'member'): { name: string; role: UserRole } {
  return { name, role };
}
