import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Account, ProfileInput } from './account';
import { accountApi } from './account-api';
import { ApiError } from './http';
import { authExpired } from './jwt';
import { ErrorState, Loading } from './ui';

const sessionKey = ['session'] as const;
type SessionState = { user: Account | null; signedOut: boolean };
type SessionValue = {
  user: Account | null;
  signedOut: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (values: ProfileInput) => Promise<Account>;
};
const Session = createContext<SessionValue | null>(null);
export function SessionProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const session = useQuery({
    queryKey: sessionKey,
    queryFn: async ({ signal }): Promise<SessionState> => ({
      user: await accountApi.current(signal),
      signedOut: false,
    }),
    refetchOnWindowFocus: 'always',
    retry: false,
  });
  useEffect(() => {
    const clearSession = () => {
      void client.cancelQueries({ queryKey: sessionKey });
      client.setQueryData<SessionState>(sessionKey, { user: null, signedOut: false });
    };
    window.addEventListener(authExpired, clearSession);
    return () => window.removeEventListener(authExpired, clearSession);
  }, [client]);
  async function accept(user: Account | null, signedOut = false) {
    await client.cancelQueries({ queryKey: sessionKey });
    client.setQueryData<SessionState>(sessionKey, { user, signedOut });
  }
  if (session.isPending)
    return (
      <main>
        <Loading />
      </main>
    );
  // A transient background refresh failure should preserve the user's open form.
  if (
    session.data === undefined ||
    (session.error instanceof ApiError && session.error.status === 403)
  )
    return (
      <main>
        <ErrorState error={session.error} retry={() => void session.refetch()} />
      </main>
    );
  return (
    <Session.Provider
      value={{
        ...session.data,
        async signIn(username, password) {
          const user = await accountApi.signIn({ username, password });
          await accept(user);
        },
        async signOut() {
          await accountApi.signOut();
          await accept(null, true);
        },
        async updateProfile(values) {
          try {
            const user = await accountApi.save(values);
            if (client.getQueryData<SessionState>(sessionKey)?.user?.id === user.id)
              await accept(user);
            return user;
          } catch (error) {
            if (error instanceof ApiError && error.status === 401) await accept(null);
            throw error;
          }
        },
      }}
    >
      {children}
    </Session.Provider>
  );
}
export function useSession() {
  const session = useContext(Session);
  if (!session) throw new Error('SessionProvider is required');
  return session;
}
