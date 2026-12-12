import { describe, expect, it } from "vitest";

import { mergeGalleryPage, type GalleryState } from "@/modules/community/gallery-paging";

const PAGE = 24;
const key = (n: number) => String(n);
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);
const empty: GalleryState<number> = { rows: [], total: null, done: false };

describe("mergeGalleryPage", () => {
  it("keeps paging while the first page reports more rows", () => {
    const first = mergeGalleryPage(empty, { rows: range(0, 24), total: 26 }, PAGE, key);
    expect(first).toEqual({ rows: range(0, 24), total: 26, done: false });
  });

  it("ends paging when an artwork is withdrawn before the short last page", () => {
    const first = mergeGalleryPage(empty, { rows: range(0, 24), total: 26 }, PAGE, key);
    const last = mergeGalleryPage(first, { rows: [24], total: null }, PAGE, key);
    expect(last).toEqual({ rows: range(0, 25), total: 25, done: true });
    const extra = mergeGalleryPage(last, { rows: [], total: null }, PAGE, key);
    expect(extra.done).toBe(true);
  });

  it("finishes on a full first page that already covers the total", () => {
    expect(mergeGalleryPage(empty, { rows: range(0, 24), total: 24 }, PAGE, key)).toMatchObject({ total: 24, done: true });
  });

  it("ignores rows that shifted into a later page twice", () => {
    const first = mergeGalleryPage(empty, { rows: range(0, 24), total: 30 }, PAGE, key);
    const next = mergeGalleryPage(first, { rows: [23, ...range(24, 30)], total: null }, PAGE, key);
    expect(next.rows).toEqual(range(0, 30));
    expect(next.done).toBe(true);
  });
});
