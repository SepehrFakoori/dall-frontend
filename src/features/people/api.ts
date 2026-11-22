import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { ApiError } from '../../shared/http';
import { authenticatedRequest } from '../../shared/jwt';
import {
  directorySchema,
  personSchema,
  type CreatePerson,
  type Membership,
  type PermissionsUpdate,
} from './model';

async function demoDirectory() {
  const [{ demoAccountId }, { demoPeople }] = await Promise.all([
    import('../account/demo-api'),
    import('./demo-directory'),
  ]);
  return { userId: demoAccountId(), demoPeople };
}

const endpoint = (organization: number) => `/organizations/${organization}/people/`;
export const directoryKey = (organization: number) =>
  ['organization', organization, 'people'] as const;

async function request<T>(schema: z.ZodType<T>, path: string, options: RequestInit) {
  const result = schema.safeParse(await authenticatedRequest<unknown>(path, options));
  if (!result.success) throw new ApiError('network', 502);
  return result.data;
}

export const directoryQuery = (organization: number) =>
  queryOptions({
    queryKey: directoryKey(organization),
    queryFn: async ({ signal }) => {
      if (import.meta.env.VITE_API_MODE === 'mock') {
        const { userId, demoPeople } = await demoDirectory();
        return demoPeople.list(userId);
      }
      return request(directorySchema, endpoint(organization), { signal });
    },
  });

export const peopleApi = {
  async create(organization: number, values: CreatePerson) {
    if (import.meta.env.VITE_API_MODE === 'mock') {
      const { userId, demoPeople } = await demoDirectory();
      return demoPeople.create(userId, values);
    }
    return request(personSchema, endpoint(organization), {
      method: 'POST',
      body: JSON.stringify(values),
    });
  },
  async assign(organization: number, id: number, values: Membership) {
    if (import.meta.env.VITE_API_MODE === 'mock') {
      const { userId, demoPeople } = await demoDirectory();
      return demoPeople.assign(userId, id, values);
    }
    return request(personSchema, `${endpoint(organization)}${id}/membership/`, {
      method: 'PATCH',
      body: JSON.stringify(values),
    });
  },
  async permissions(organization: number, id: number, values: PermissionsUpdate) {
    if (import.meta.env.VITE_API_MODE === 'mock') {
      const { userId, demoPeople } = await demoDirectory();
      return demoPeople.updatePermissions(userId, id, values);
    }
    return request(personSchema, `${endpoint(organization)}${id}/permissions/`, {
      method: 'PATCH',
      body: JSON.stringify(values),
    });
  },
};
