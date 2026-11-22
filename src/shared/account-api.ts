import { z } from 'zod';
import type { Account, ProfileInput } from './account';
import { ApiError, request } from './http';
import {
  authenticatedRequest,
  beginJwtSession,
  clearJwtSession,
  endJwtSession,
  hasJwtSession,
  jwtMode,
} from './jwt';

export const demoMode = import.meta.env.VITE_API_MODE === 'mock';
type Credentials = { username: string; password: string };
type SessionResponse = { user: Account };

export interface AccountApi {
  current(signal?: AbortSignal): Promise<Account | null>;
  signIn(credentials: Credentials): Promise<Account>;
  signOut(): Promise<void>;
  save(profile: ProfileInput): Promise<Account>;
}

const djangoApi: AccountApi = {
  async current(signal) {
    try {
      return (await request<{ user: Account | null }>('/auth/session/', { signal })).user;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  async signIn(credentials) {
    return (
      await request<SessionResponse>('/auth/login/', {
        method: 'POST',
        body: JSON.stringify(credentials),
      })
    ).user;
  },
  signOut() {
    return request<void>('/auth/logout/', { method: 'POST' });
  },
  async save(values) {
    return (
      await request<SessionResponse>('/auth/profile/', {
        method: 'PATCH',
        body: JSON.stringify(values),
      })
    ).user;
  },
};
const userSchema = z.object({
  id: z.int().transform(String),
  username: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  email: z.string().default(''),
  workspace_access: z.unknown().optional(),
});

async function jwtUser(options?: RequestInit): Promise<Account> {
  return userSchema.parse(await authenticatedRequest<unknown>('/users/me/', options));
}

const jwtApi: AccountApi = {
  async current(signal) {
    if (!hasJwtSession()) return null;
    try {
      return await jwtUser({ signal });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearJwtSession();
        return null;
      }
      throw error;
    }
  },
  async signIn(credentials) {
    await beginJwtSession(credentials);
    try {
      return await jwtUser();
    } catch (error) {
      clearJwtSession();
      throw error;
    }
  },
  signOut: endJwtSession,
  save(values) {
    return jwtUser({ method: 'PATCH', body: JSON.stringify(values) });
  },
};

const loadDemoAccount = () => import('../features/account/demo-api').then(({ demoApi }) => demoApi);

export const accountApi: AccountApi =
  import.meta.env.VITE_API_MODE === 'mock'
    ? {
        current: async () => (await loadDemoAccount()).current(),
        signIn: async (credentials) => (await loadDemoAccount()).signIn(credentials),
        signOut: async () => (await loadDemoAccount()).signOut(),
        save: async (profile) => (await loadDemoAccount()).save(profile),
      }
    : jwtMode
      ? jwtApi
      : djangoApi;
