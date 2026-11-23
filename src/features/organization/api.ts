import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { demoMode } from '../../shared/account-api';
import { ApiError } from '../../shared/http';
import { authenticatedRequest } from '../../shared/jwt';
import { collectPages, pageQuery, readPage } from '../../shared/pagination';
import {
  createdMembershipSchema,
  organizationMembershipSchema,
  organizationSchema,
  organizationUserSchema,
  type CreateMember,
} from './model';

const endpoint = '/tenant/';
const membershipsEndpoint = (id: number) => `${endpoint}${id}/memberships/`;
export const membershipsKey = (id: number) => ['organization', id, 'memberships'] as const;
export const organizationUsersKey = ['organization', 'users'] as const;

async function read<T>(schema: z.ZodType<T>, path: string, options: RequestInit): Promise<T> {
  const result = schema.safeParse(await authenticatedRequest<unknown>(path, options));
  if (!result.success) throw new ApiError('network', 502);
  return result.data;
}

export const tenantsQuery = () =>
  queryOptions({
    queryKey: ['tenants'],
    queryFn: async ({ signal }) =>
      demoMode
        ? [{ id: 1, name: 'Dall Industries' }]
        : (
            await collectPages(
              (page, signal) => readPage(organizationSchema, endpoint, page, { signal }),
              signal,
            )
          ).results,
  });

export const membershipsQuery = (id: number, page: number | null) =>
  pageQuery(membershipsKey(id), page, (number, signal) =>
    readPage(organizationMembershipSchema, membershipsEndpoint(id), number, { signal }),
  );

export const organizationUsersQuery = () =>
  queryOptions({
    queryKey: organizationUsersKey,
    queryFn: async ({ signal }) =>
      (
        await collectPages(
          (page, signal) => readPage(organizationUserSchema, '/users/', page, { signal }),
          signal,
        )
      ).results,
  });

export const organizationMembersApi = {
  add: (tenant: number, user: number) =>
    read(organizationMembershipSchema, membershipsEndpoint(tenant), {
      method: 'POST',
      body: JSON.stringify({ tenant, user }),
    }),
  create: (tenant: number, values: CreateMember) =>
    read(createdMembershipSchema, `${membershipsEndpoint(tenant)}create-user/`, {
      method: 'POST',
      body: JSON.stringify(values),
    }),
};
