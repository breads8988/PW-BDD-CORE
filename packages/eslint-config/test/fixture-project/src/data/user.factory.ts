import type { UserRole } from '../api/schemas';
import type { AdminRole } from '../api/schemas/role';

export function buildUser(name: string, role: UserRole | AdminRole = 'member'): { name: string; role: string } {
  return { name, role };
}
