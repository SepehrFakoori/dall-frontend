import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { demoMode } from '../../shared/account-api';
import { ApiError, type RequestOptions } from '../../shared/http';
import { authenticatedRequest } from '../../shared/jwt';
import { collectPages, localPage, pageQuery, readPage } from '../../shared/pagination';
import { demoAccountTypes, demoBanks, demoCheckOptions, demoChecks } from './demo-api';
import {
  accountTypeSchema,
  bankSchema,
  checkAmountSchema,
  checkOptionSchema,
  checkSchema,
  type AccountTypeInput,
  type BankInput,
  type CheckCatalog,
  type CheckFilters,
  type CheckInput,
  type CheckOptionInput,
} from './model';

const banksEndpoint = '/finance/bank-accounts/';
const bankEndpoint = (id: number) => `${banksEndpoint}${id}/`;
const accountTypesEndpoint = '/finance/accounts-types/';
const accountTypeEndpoint = (id: number) => `${accountTypesEndpoint}${id}/`;
const checksEndpoint = '/finance/checks/';
const checkEndpoint = (id: number) => `${checksEndpoint}${id}/`;
const catalogEndpoints = { types: '/finance/checks-types/', statuses: '/finance/checks-status/' };

function checksParams({ types, statuses, dateFrom, dateTo }: CheckFilters) {
  const params = new URLSearchParams();
  if (types?.length) params.set('type', types.join(','));
  if (statuses?.length) params.set('status', statuses.join(','));
  if (dateFrom) params.set('date_from', dateFrom);
  if (dateTo) params.set('date_to', dateTo);
  return params;
}

async function read<T>(schema: z.ZodType<T>, path: string, options?: RequestOptions): Promise<T> {
  const data = await authenticatedRequest<unknown>(path, options);
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new ApiError('network', 502);
  return parsed.data;
}

function parseChecksJson(text: string): unknown {
  // Quote the integer token before parsing can round it. Match complete JSON strings
  // so a description containing text that looks like an amount is left intact.
  const tokens = /("amount"\s*:\s*)(0|[1-9]\d*)(?=\s*[,}])|"(?:[^"\\]|\\.)*"/g;
  return JSON.parse(
    text.replace(tokens, (token, key, amount) => (key ? `${key}"${amount}"` : token)),
  );
}

function checkBody({ amount, ...fields }: CheckInput) {
  // The API expects a JSON integer, including values outside Number's safe range.
  return `${JSON.stringify(fields).slice(0, -1)},"amount":${checkAmountSchema.parse(amount)}}`;
}

export const banksApi = demoMode
  ? { ...demoBanks, list: async (page: number) => localPage(await demoBanks.list(), page) }
  : {
      list: (page: number, signal?: AbortSignal) =>
        readPage(bankSchema, banksEndpoint, page, { signal }),
      detail: (id: number, signal?: AbortSignal) => read(bankSchema, bankEndpoint(id), { signal }),
      save: (values: BankInput, id?: number) =>
        read(bankSchema, id === undefined ? banksEndpoint : bankEndpoint(id), {
          method: id === undefined ? 'POST' : 'PATCH',
          body: JSON.stringify(values),
        }),
      remove: (id: number) => authenticatedRequest<void>(bankEndpoint(id), { method: 'DELETE' }),
    };

export const accountTypesApi = demoMode
  ? {
      ...demoAccountTypes,
      list: async (page: number) => localPage(await demoAccountTypes.list(), page),
    }
  : {
      list: (page: number, signal?: AbortSignal) =>
        readPage(accountTypeSchema, accountTypesEndpoint, page, { signal }),
      detail: (id: number, signal?: AbortSignal) =>
        read(accountTypeSchema, accountTypeEndpoint(id), { signal }),
      save: (values: AccountTypeInput, id?: number) =>
        read(accountTypeSchema, id === undefined ? accountTypesEndpoint : accountTypeEndpoint(id), {
          method: id === undefined ? 'POST' : 'PATCH',
          body: JSON.stringify(values),
        }),
      async remove(id: number) {
        const banks = await collectPages(banksApi.list);
        if (banks.results.some((bank) => bank.account_type === id))
          throw new ApiError('recordInUse', 409);
        await authenticatedRequest<void>(accountTypeEndpoint(id), { method: 'DELETE' });
      },
    };

export const bankKey = ['finance', 'banks'] as const;
export const accountTypesKey = ['finance', 'account-types'] as const;
export const checkKey = ['finance', 'checks'] as const;
export const catalogKey = (catalog: CheckCatalog) => ['finance', 'check-options', catalog] as const;

export const banksQuery = (page: number | null) => pageQuery(bankKey, page, banksApi.list);
export const accountTypesPageQuery = (page: number | null) =>
  pageQuery(accountTypesKey, page, accountTypesApi.list);
export const accountTypesQuery = () => ({
  ...accountTypesPageQuery(null),
  select: (page: { results: z.infer<typeof accountTypeSchema>[] }) => page.results,
});
export const accountTypeQuery = (id: number) =>
  queryOptions({
    queryKey: [...accountTypesKey, id],
    queryFn: ({ signal }) => accountTypesApi.detail(id, signal),
  });
export const bankQuery = (id: number) =>
  queryOptions({
    queryKey: [...bankKey, id],
    queryFn: ({ signal }) => banksApi.detail(id, signal),
  });
export const checksApi = demoMode
  ? {
      ...demoChecks,
      list: async (filters: CheckFilters, page: number) =>
        localPage(await demoChecks.list(filters), page),
    }
  : {
      list: (filters: CheckFilters, page: number, signal?: AbortSignal) =>
        readPage(
          checkSchema,
          checksEndpoint,
          page,
          { signal, parseJson: parseChecksJson },
          checksParams(filters),
        ),
      detail: (id: number, signal?: AbortSignal) =>
        read(checkSchema, checkEndpoint(id), { signal, parseJson: parseChecksJson }),
      save: (values: CheckInput, id?: number) =>
        read(checkSchema, id === undefined ? checksEndpoint : checkEndpoint(id), {
          method: id === undefined ? 'POST' : 'PATCH',
          body: checkBody(values),
          parseJson: parseChecksJson,
        }),
      remove: (id: number) => authenticatedRequest<void>(checkEndpoint(id), { method: 'DELETE' }),
    };

export const checkOptionsApi = demoMode
  ? {
      ...demoCheckOptions,
      list: async (catalog: CheckCatalog, page: number) =>
        localPage(await demoCheckOptions.list(catalog), page),
    }
  : {
      list: (catalog: CheckCatalog, page: number, signal?: AbortSignal) =>
        readPage(checkOptionSchema, catalogEndpoints[catalog], page, { signal }),
      detail: (catalog: CheckCatalog, id: number, signal?: AbortSignal) =>
        read(checkOptionSchema, `${catalogEndpoints[catalog]}${id}/`, { signal }),
      save: (catalog: CheckCatalog, values: CheckOptionInput, id?: number) =>
        read(
          checkOptionSchema,
          id === undefined ? catalogEndpoints[catalog] : `${catalogEndpoints[catalog]}${id}/`,
          {
            method: id === undefined ? 'POST' : 'PATCH',
            body: JSON.stringify(values),
          },
        ),
      async remove(catalog: CheckCatalog, id: number) {
        const checks = await checksApi.list({ [catalog]: [id] }, 1);
        if (checks.count) throw new ApiError('recordInUse', 409);
        await authenticatedRequest<void>(`${catalogEndpoints[catalog]}${id}/`, {
          method: 'DELETE',
        });
      },
    };

export const checksQuery = (filters: CheckFilters, page: number | null) =>
  pageQuery([...checkKey, filters], page, (number, signal) =>
    checksApi.list(filters, number, signal),
  );
export const checkQuery = (id: number) =>
  queryOptions({
    queryKey: [...checkKey, id],
    queryFn: ({ signal }) => checksApi.detail(id, signal),
  });
export const catalogPageQuery = (catalog: CheckCatalog, page: number | null) =>
  pageQuery(catalogKey(catalog), page, (number, signal) =>
    checkOptionsApi.list(catalog, number, signal),
  );
export const catalogQuery = (catalog: CheckCatalog) => ({
  ...catalogPageQuery(catalog, null),
  select: (page: { results: z.infer<typeof checkOptionSchema>[] }) => page.results,
});
export const catalogItemQuery = (catalog: CheckCatalog, id: number) =>
  queryOptions({
    queryKey: [...catalogKey(catalog), id],
    queryFn: ({ signal }) => checkOptionsApi.detail(catalog, id, signal),
  });
