const PUBLIC_PAGE_SIZE = 1000;
export const PUBLIC_BENCHMARK_ROW_CAP = 5000;

export interface PageResponse<T> {
  data: T[] | null;
  error: { message: string } | null;
  count: number | null;
}

export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number, withCount: boolean) => PromiseLike<PageResponse<T>>,
  { pageSize = PUBLIC_PAGE_SIZE, cap = PUBLIC_BENCHMARK_ROW_CAP } = {},
): Promise<{ rows: T[]; total: number }> {
  const rows: T[] = [];
  let total: number | null = null;
  while (rows.length < cap) {
    const from = rows.length;
    const to = Math.min(from + pageSize, cap) - 1;
    const res = await fetchPage(from, to, from === 0);
    if (res.error) throw new Error(res.error.message);
    if (from === 0) total = res.count;
    const page = res.data ?? [];
    rows.push(...page);
    if (page.length === 0) break;
    if (total !== null ? rows.length >= total : page.length < to - from + 1) break;
  }
  return { rows, total: Math.max(total ?? rows.length, rows.length) };
}
