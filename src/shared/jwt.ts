import { z } from 'zod';
import { ApiError, request, type RequestOptions } from './http';

const tokensSchema = z.object({ access: z.string().min(1), refresh: z.string().min(1) });
const refreshSchema = tokensSchema.partial({ refresh: true });
type Session = {
  access?: string;
  refresh: string;
  refreshing?: Promise<void>;
  signingOut?: boolean;
};

export const authExpired = 'dall:auth-expired';
export const jwtMode = import.meta.env.VITE_API_MODE === 'jwt';
const refreshKey = 'dall.auth.refresh';
const storedRefresh = jwtMode ? readRefreshToken() : null;
let session: Session | undefined = storedRefresh ? { refresh: storedRefresh } : undefined;
const unauthorized = () => new ApiError('unauthorized', 401);
const expired = (error: unknown) => error instanceof ApiError && error.status === 401;

function readRefreshToken() {
  try {
    return window.sessionStorage.getItem(refreshKey);
  } catch {
    return null;
  }
}

function storeRefreshToken(token?: string) {
  try {
    if (token) window.sessionStorage.setItem(refreshKey, token);
    else window.sessionStorage.removeItem(refreshKey);
  } catch {
    // The in-memory session also works in browsers with storage disabled.
  }
}

export function hasJwtSession() {
  return session !== undefined;
}

export async function beginJwtSession(credentials: { username: string; password: string }) {
  const result = await request<unknown>('/login/', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
  session = tokensSchema.parse(result);
  storeRefreshToken(session.refresh);
}

export function clearJwtSession() {
  session = undefined;
  storeRefreshToken();
}

export async function endJwtSession() {
  const current = session;
  if (!current) return;
  current.signingOut = true;
  try {
    await current.refreshing;
    await request<void>('/logout/', {
      method: 'POST',
      body: JSON.stringify({ refresh: current.refresh }),
      responseType: 'empty',
    });
    if (session === current) clearJwtSession();
  } finally {
    current.signingOut = false;
  }
}

async function refresh(current: Session) {
  try {
    const updated = refreshSchema.parse(
      await request<unknown>('/refresh/', {
        method: 'POST',
        body: JSON.stringify({ refresh: current.refresh }),
      }),
    );
    current.access = updated.access;
    if (updated.refresh && session === current) {
      current.refresh = updated.refresh;
      storeRefreshToken(current.refresh);
    }
  } catch (error) {
    if (expired(error) && session === current) {
      clearJwtSession();
      window.dispatchEvent(new Event(authExpired));
    }
    throw error;
  } finally {
    current.refreshing = undefined;
  }
}

export async function authenticatedRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  if (!jwtMode) return request<T>(path, options);
  const current = session;
  if (!current) throw unauthorized();
  const send = () => {
    options.signal?.throwIfAborted();
    if (session !== current || !current.access) throw unauthorized();
    const headers = new Headers(options.headers);
    headers.set('Authorization', `Bearer ${current.access}`);
    return request<T>(path, { ...options, headers });
  };
  const restoring = current.access === undefined;
  if (restoring) {
    if (current.signingOut) throw unauthorized();
    current.refreshing ??= refresh(current);
  }
  await current.refreshing;
  const attemptedAccess = current.access;
  try {
    return await send();
  } catch (error) {
    if (restoring || !expired(error) || session !== current || current.signingOut) throw error;
    if (current.access === attemptedAccess) {
      current.refreshing ??= refresh(current);
      await current.refreshing;
    }
    return send();
  }
}
