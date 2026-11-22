import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { demoMode } from '../../shared/account-api';
import { ApiError } from '../../shared/http';
import { authenticatedRequest } from '../../shared/jwt';
import { demoBanks, demoCheckOptions, demoChecks } from './demo-api';
import {
  bankSchema,
  checkOptionSchema,
  checkSchema,
  organizationSchema,
  type BankInput,
  type CheckCatalog,
  type CheckInput,
  type CheckOptionInput,
} from './model';

const banksEndpoint = '/finance/bank-accounts/';
const bankEndpoint = (id: number) => `${banksEndpoint}${id}/`;
const checksEndpoint = '/finance/checks/';
const checkEndpoint = (id: number) => `${checksEndpoint}${id}/`;
const catalogEndpoints = { types: '/finance/checks-types/', statuses: '/finance/checks-status/' };

async function read<T>(schema: z.ZodType<T>, path: string, options?: RequestInit): Promise<T> {
  const data = await authenticatedRequest<unknown>(path, options);
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new ApiError('network', 502);
  return parsed.data;
}

export const banksApi = demoMode
  ? demoBanks
  : {
      list: (signal?: AbortSignal) => read(z.array(bankSchema), banksEndpoint, { signal }),
      detail: (id: number, signal?: AbortSignal) => read(bankSchema, bankEndpoint(id), { signal }),
      save: (values: BankInput, id?: number) =>
        read(bankSchema, id === undefined ? banksEndpoint : bankEndpoint(id), {
          method: id === undefined ? 'POST' : 'PATCH',
          body: JSON.stringify(values),
        }),
      remove: (id: number) => authenticatedRequest<void>(bankEndpoint(id), { method: 'DELETE' }),
    };

export const bankKey = ['finance', 'banks'] as const;
export const checkKey = ['finance', 'checks'] as const;
export const catalogKey = (catalog: CheckCatalog) => ['finance', 'check-options', catalog] as const;

export const banksQuery = () =>
  queryOptions({ queryKey: bankKey, queryFn: ({ signal }) => banksApi.list(signal) });
export const bankQuery = (id: number) =>
  queryOptions({
    queryKey: [...bankKey, id],
    queryFn: ({ signal }) => banksApi.detail(id, signal),
  });
export const organizationsQuery = () =>
  queryOptions({
    queryKey: ['finance', 'organizations'],
    queryFn: ({ signal }) =>
      demoMode
        ? Promise.resolve([{ id: 1, name: 'Dall Industries' }])
        : read(z.array(organizationSchema), '/organizations/', { signal }),
  });
export const checksApi = demoMode
  ? demoChecks
  : {
      list: (signal?: AbortSignal) => read(z.array(checkSchema), checksEndpoint, { signal }),
      detail: (id: number, signal?: AbortSignal) =>
        read(checkSchema, checkEndpoint(id), { signal }),
      save: (values: CheckInput, id?: number) =>
        read(checkSchema, id === undefined ? checksEndpoint : checkEndpoint(id), {
          method: id === undefined ? 'POST' : 'PATCH',
          body: JSON.stringify(values),
        }),
      remove: (id: number) => authenticatedRequest<void>(checkEndpoint(id), { method: 'DELETE' }),
    };

export const checkOptionsApi = demoMode
  ? demoCheckOptions
  : {
      list: (catalog: CheckCatalog, signal?: AbortSignal) =>
        read(z.array(checkOptionSchema), catalogEndpoints[catalog], { signal }),
      save: (catalog: CheckCatalog, values: CheckOptionInput, id?: number) =>
        read(
          checkOptionSchema,
          id === undefined ? catalogEndpoints[catalog] : `${catalogEndpoints[catalog]}${id}/`,
          {
            method: id === undefined ? 'POST' : 'PATCH',
            body: JSON.stringify(values),
          },
        ),
      remove: (catalog: CheckCatalog, id: number) =>
        authenticatedRequest<void>(`${catalogEndpoints[catalog]}${id}/`, { method: 'DELETE' }),
    };

export const checksQuery = () =>
  queryOptions({
    queryKey: checkKey,
    queryFn: ({ signal }) => checksApi.list(signal),
  });
export const checkQuery = (id: number) =>
  queryOptions({
    queryKey: [...checkKey, id],
    queryFn: ({ signal }) => checksApi.detail(id, signal),
  });
export const catalogQuery = (catalog: CheckCatalog) =>
  queryOptions({
    queryKey: catalogKey(catalog),
    queryFn: ({ signal }) => checkOptionsApi.list(catalog, signal),
  });
