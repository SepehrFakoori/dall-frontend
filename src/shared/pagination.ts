import { queryOptions, type QueryKey } from '@tanstack/react-query';
import { z } from 'zod';
import { ApiError, type RequestOptions } from './http';
import { authenticatedRequest } from './jwt';

export type Page<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

type LoadPage<T> = (page: number, signal?: AbortSignal) => Promise<Page<T>>;

export async function readPage<T>(
  item: z.ZodType<T>,
  path: string,
  page: number,
  options: RequestOptions = {},
  params = new URLSearchParams(),
): Promise<Page<T>> {
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  const response = await authenticatedRequest<unknown>(query ? `${path}?${query}` : path, options);
  const result = z
    .object({
      count: z.int().nonnegative(),
      next: z.string().nullable().default(null),
      previous: z.string().nullable().default(null),
      results: z.array(item),
    })
    .safeParse(response);
  if (!result.success) throw new ApiError('network', 502);
  return result.data;
}

export async function collectPages<T>(load: LoadPage<T>, signal?: AbortSignal): Promise<Page<T>> {
  const results: T[] = [];
  let page = 1;
  // Resolve page numbers against our own API path. Django's links can point to the upstream origin.
  while (true) {
    signal?.throwIfAborted();
    const batch = await load(page++, signal);
    for (const item of batch.results) results.push(item);
    if (!batch.next) return { count: results.length, next: null, previous: null, results };
    if (batch.results.length === 0) throw new ApiError('network', 502);
  }
}

export function pageQuery<T>(key: QueryKey, page: number | null, load: LoadPage<T>) {
  return queryOptions({
    queryKey: [...key, 'list', page],
    queryFn: ({ signal }) => (page === null ? collectPages(load, signal) : load(page, signal)),
  });
}

export function localPage<T>(records: T[], page: number, size = 12): Page<T> {
  const offset = (page - 1) * size;
  return {
    count: records.length,
    next: offset + size < records.length ? String(page + 1) : null,
    previous: page > 1 ? String(page - 1) : null,
    results: records.slice(offset, offset + size),
  };
}
