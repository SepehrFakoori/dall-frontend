import { ApiError } from '../../shared/http';
import { profileSchema, type Account, type ProfileInput } from '../../shared/account';
import type { AccountApi } from '../../shared/account-api';
import { demoPeople } from '../people/demo-directory';
import { demoPassword, demoUsernames } from './demo-credentials';

const demoSession = 'dall.demo.signed-in';
const demoProfile = 'dall.demo.profile.v1';
const temporaryProfiles = new Map<number, ProfileInput>();
const seedProfile: ProfileInput = {
  first_name: 'Demo',
  last_name: 'Admin',
  email: 'demo@example.com',
};

export function demoAccountId() {
  const saved = sessionStorage.getItem(demoSession);
  return saved === 'yes' ? 1 : Number(saved);
}

function demoProfileKey(id: number) {
  return id === 1 ? demoProfile : `${demoProfile}.${id}`;
}

function sampleAccount(id: number): Account | null {
  const person = demoPeople.identity(id);
  if (!person) return null;
  let profile =
    temporaryProfiles.get(id) ??
    (id === 1 ? seedProfile : { first_name: '', last_name: '', email: '' });
  try {
    const saved = profileSchema.safeParse(
      JSON.parse(localStorage.getItem(demoProfileKey(id)) || 'null'),
    );
    if (saved.success) profile = saved.data;
  } catch {
    /* A damaged sample profile can be replaced on the next save. */
  }
  return { ...profile, ...person, id: id === 1 ? 'sample' : `demo-${id}` };
}

export const demoApi: AccountApi = {
  async current() {
    return sampleAccount(demoAccountId());
  },
  async signIn({ username, password }) {
    const id = await demoPeople.authenticate(username, password, demoPassword);
    const account = id && sampleAccount(id);
    if (!account) throw new ApiError('unauthorized', 401);
    sessionStorage.setItem(demoSession, String(id));
    return account;
  },
  async signOut() {
    sessionStorage.removeItem(demoSession);
  },
  async save(values) {
    const id = demoAccountId();
    const account = sampleAccount(id);
    if (!account) throw new ApiError('unauthorized', 401);
    const profile = profileSchema.parse(values);
    if (id <= demoUsernames.length)
      localStorage.setItem(demoProfileKey(id), JSON.stringify(profile));
    else temporaryProfiles.set(id, profile);
    return { ...account, ...profile };
  },
};
