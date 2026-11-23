export function djangoPage<T>(records: T[], url: URL, size = 12) {
  const page = Number(url.searchParams.get('page') ?? 1);
  const offset = (page - 1) * size;
  const link = (number: number) => {
    const target = new URL(url.pathname + url.search, 'http://django.test');
    target.searchParams.set('page', String(number));
    return target.href;
  };
  return {
    count: records.length,
    next: offset + size < records.length ? link(page + 1) : null,
    previous: page > 1 ? link(page - 1) : null,
    results: records.slice(offset, offset + size),
  };
}
