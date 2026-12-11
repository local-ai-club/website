export interface GalleryState<T> {
  rows: T[];
  total: number | null;
  done: boolean;
}

export function mergeGalleryPage<T>(
  state: GalleryState<T>,
  page: { rows: T[]; total: number | null },
  pageSize: number,
  keyOf: (row: T) => string,
): GalleryState<T> {
  const seen = new Set(state.rows.map(keyOf));
  const rows = [...state.rows, ...page.rows.filter((row) => !seen.has(keyOf(row)))];
  const done = page.rows.length < pageSize || (page.total ?? state.total ?? Infinity) <= rows.length;
  return { rows, total: done ? rows.length : (page.total ?? state.total), done };
}
