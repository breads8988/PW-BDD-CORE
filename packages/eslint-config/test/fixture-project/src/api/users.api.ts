import { baseURL } from '../../project.config';
import type { UserRole } from './schemas';

const defaultRole: UserRole = 'member';

export const usersApi = { baseURL, defaultRole };
