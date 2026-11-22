import { z } from 'zod';
import { ApiError, request } from './http';

const tokensSchema = z.object({ access: z.string().min(1), refresh: z.string().min(1) });
const refreshSchema = tokensSchema.partial({ refresh: true });
type Tokens = z.infer<typeof tokensSchema>;
type Session = { tokens: Tokens; refreshing?: Promise<void>; signingOut?: boolean };
let session: Session | undefined;

export const authExpired = 'dall:auth-expired';
export const jwtMode = import.meta.env.VITE_API_MODE === 'jwt';
const unauthorized = () => new ApiError('unauthorized', 401);
const expired = (error: unknown) => error instanceof ApiError && error.status === 401;

export function hasJwtSession() {
  return session !== undefined;
}

export async function beginJwtSession(credentials: { username: string; password: string }) {
  const result = await request<unknown>('/login/', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
  session = { tokens: tokensSchema.parse(result) };
}

export function clearJwtSession() {
  session = undefined;
}

export async function endJwtSession() {
  const current = session;
  if (!current) return;
  current.signingOut = true;
  try {
    await current.refreshing;
    await request<void>('/logout/', {
      method: 'POST',
      body: JSON.stringify({ refresh: current.tokens.refresh }),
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
        body: JSON.stringify({ refresh: current.tokens.refresh }),
      }),
    );
    current.tokens = { access: updated.access, refresh: updated.refresh ?? current.tokens.refresh };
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

export async function authenticatedRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!jwtMode) return request<T>(path, options);
  const current = session;
  if (!current) throw unauthorized();
  const send = () => {
    options.signal?.throwIfAborted();
    if (session !== current) throw unauthorized();
    const headers = new Headers(options.headers);
    headers.set('Authorization', `Bearer ${current.tokens.access}`);
    return request<T>(path, { ...options, headers });
  };
  await current.refreshing;
  const attemptedAccess = current.tokens.access;
  try {
    return await send();
  } catch (error) {
    if (!expired(error) || session !== current || current.signingOut) throw error;
    if (current.tokens.access === attemptedAccess) {
      current.refreshing ??= refresh(current);
      await current.refreshing;
    }
    return send();
  }
}
