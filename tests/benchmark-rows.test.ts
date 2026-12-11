import { describe, expect, it } from "vitest";

import {
  aggregateToRow,
  buildHardwareIndex,
  filterRows,
  groupByArtifact,
  hardwareOptions,
  officialToRow,
  sortRows,
  submissionToRow,
  summarize,
  type BenchmarkFilters,
} from "@/modules/community/benchmark-rows";
import {
  DEFAULT_VIEW_STATE,
  hasActiveFilters,
  parseViewState,
  serializeViewState,
} from "@/modules/community/benchmark-url-state";
import type {
  PublicBenchmarkSubmission,
  PublicCommunityAggregate,
} from "@/modules/community/contracts";
import type { OfficialBenchmarkEntry } from "@/modules/community/official-catalog";
import { fetchAllPages } from "@/modules/community/paged-fetch";

function official(overrides: Partial<OfficialBenchmarkEntry>): OfficialBenchmarkEntry {
  return {
    id: "o1",
    artifact_id: "model-a",
    model_title: "Model A",
    quantization: "Q4_K_M",
    model_publisher: "acme",
    artifact_publisher: "",
    sources: [{ platform: "huggingface", repo: "acme/model-a", url: "https://huggingface.co/acme/model-a" }],
    hardware_label: "Apple M4 Max 64GB",
    engine: "llama.cpp",
    backend: "metal",
    suite: "zh-core",
    bundle_version: "3.1.0",
    scorer_version: "v3",
    reasoning_mode: "off",
    speed_metric: "decode_tps",
    speed_tps: 50,
    passed: 90,
    total: 100,
    pass_rate: 0.9,
    peak_mem_bytes: null,
    measured_at: "2026-11-01T00:00:00Z",
    ...overrides,
  };
}

function submission(overrides: Partial<PublicBenchmarkSubmission>): PublicBenchmarkSubmission {
  return {
    id: 1,
    artifact_id: "model-b",
    engine: "mlx",
    backend: "metal",
    suite: "zh-core",
    bundle_version: "3.1.0",
    scorer_version: "v3",
    reasoning_mode: "off",
    speed_metric: "decode_tps",
    speed_tps: 30,
    passed: 80,
    total: 100,
    pass_rate: 0.8,
    peak_mem_bytes: null,
    hardware_label: "Apple M4 Max 64GB",
    hardware_class: "apple-m4-max-64g",
    visibility: "public",
    submitter_login: "alice",
    submitter_avatar_url: null,
    verified_at: "2026-11-05T00:00:00Z",
    created_at: "2026-11-04T00:00:00Z",
    ...overrides,
  };
}

function aggregate(overrides: Partial<PublicCommunityAggregate>): PublicCommunityAggregate {
  return {
    artifact_id: "model-b",
    hardware_class: "apple-m4-max-64g",
    engine: "mlx",
    backend: "metal",
    suite: "zh-core",
    bundle_version: "3.1.0",
    scorer_version: "v3",
    reasoning_mode: "off",
    speed_metric: "decode_tps",
    median_tps: 31,
    p25_tps: 28,
    p75_tps: 34,
    median_pass_rate: 0.8,
    sample_count: 3,
    contributor_count: 2,
    updated_at: "2026-11-06T00:00:00Z",
    ...overrides,
  };
}

const NO_FILTERS: BenchmarkFilters = { query: "", hardware: "all", platform: "all", reasoning: "all" };

describe("buildHardwareIndex", () => {
  it("maps community hardware classes onto the same key as official labels", () => {
    const hw = buildHardwareIndex([official({})], [submission({})], [aggregate({})]);
    const officialRow = officialToRow(official({}), hw);
    const aggRow = aggregateToRow(aggregate({}), undefined, hw);
    expect(aggRow.hardwareKey).toBe(officialRow.hardwareKey);
    expect(aggRow.hardwareLabel).toBe("Apple M4 Max 64GB");
    expect(aggRow.speedRange).toBe("28–34");
  });

  it("falls back to a readable label for aggregate-only hardware", () => {
    const hw = buildHardwareIndex([], [], [aggregate({ hardware_class: "nvidia-rtx-4090-24gb" })]);
    const row = aggregateToRow(aggregate({ hardware_class: "nvidia-rtx-4090-24gb" }), undefined, hw);
    expect(row.hardwareLabel).toBe("Nvidia RTX 4090 24GB");
  });
});

describe("filterRows", () => {
  const hw = buildHardwareIndex([official({})], [], []);
  const rows = [
    officialToRow(official({ id: "1" }), hw),
    officialToRow(
      official({ id: "2", artifact_id: "model-c", model_title: "Model C", model_publisher: "other", sources: [], reasoning_mode: "on", hardware_label: "RTX 4090" }),
      hw,
    ),
  ];

  it("filters by reasoning, platform, hardware and query", () => {
    expect(filterRows(rows, { ...NO_FILTERS, reasoning: "on" }).map((r) => r.artifactId)).toEqual(["model-c"]);
    expect(filterRows(rows, { ...NO_FILTERS, platform: "huggingface" }).map((r) => r.artifactId)).toEqual(["model-a"]);
    expect(filterRows(rows, { ...NO_FILTERS, hardware: rows[1].hardwareKey }).map((r) => r.artifactId)).toEqual(["model-c"]);
    expect(filterRows(rows, { ...NO_FILTERS, query: "4090" }).map((r) => r.artifactId)).toEqual(["model-c"]);
    expect(filterRows(rows, { ...NO_FILTERS, query: "acme" }).map((r) => r.artifactId)).toEqual(["model-a"]);
  });
});

describe("sortRows", () => {
  const hw = buildHardwareIndex([], [], []);
  const rows = [
    officialToRow(official({ id: "a", pass_rate: 0.5, speed_tps: 90 }), hw),
    officialToRow(official({ id: "b", pass_rate: null, speed_tps: null }), hw),
    officialToRow(official({ id: "c", pass_rate: 0.9, speed_tps: 10 }), hw),
  ];
  const ids = (list: typeof rows) => list.map((r) => r.key.replace("official:", ""));

  it("sorts descending and ascending while keeping missing values last", () => {
    expect(ids(sortRows(rows, { key: "pass_rate", dir: "desc" }))).toEqual(["c", "a", "b"]);
    expect(ids(sortRows(rows, { key: "pass_rate", dir: "asc" }))).toEqual(["a", "c", "b"]);
    expect(ids(sortRows(rows, { key: "speed", dir: "desc" }))).toEqual(["a", "c", "b"]);
    expect(ids(sortRows(rows, { key: "speed", dir: "asc" }))).toEqual(["c", "a", "b"]);
  });
});

describe("groupByArtifact", () => {
  it("keeps one group per model led by its best configuration", () => {
    const hw = buildHardwareIndex([], [], []);
    const sorted = sortRows(
      [
        officialToRow(official({ id: "1", pass_rate: 0.7 }), hw),
        officialToRow(official({ id: "2", artifact_id: "model-z", pass_rate: 0.8 }), hw),
        officialToRow(official({ id: "3", pass_rate: 0.95 }), hw),
      ],
      { key: "pass_rate", dir: "desc" },
    );
    const groups = groupByArtifact(sorted);
    expect(groups.map((g) => g.key)).toEqual(["model-a", "model-z"]);
    expect(groups[0].lead.key).toBe("official:3");
    expect(groups[0].rest.map((r) => r.key)).toEqual(["official:1"]);
  });
});

describe("summarize & hardwareOptions", () => {
  it("reports best results with their hardware and counts aggregate-only hardware", () => {
    const hw = buildHardwareIndex([official({})], [submission({})], [aggregate({ hardware_class: "rtx-3060-12g" })]);
    const officialRows = [officialToRow(official({}), hw)];
    const subRows = [submissionToRow(submission({ speed_tps: 120 }), undefined, hw)];
    const summary = summarize(officialRows, subRows);
    expect(summary.totalRuns).toBe(2);
    expect(summary.bestSpeed).toMatchObject({ tps: 120, hardware: "Apple M4 Max 64GB" });
    const aggRows = [aggregateToRow(aggregate({ hardware_class: "rtx-3060-12g" }), undefined, hw)];
    const options = hardwareOptions([...officialRows, ...subRows], hw, aggRows);
    expect(options).toEqual([
      { key: officialRows[0].hardwareKey, label: "Apple M4 Max 64GB", count: 2 },
      { key: "rtx-3060-12g", label: "RTX 3060 12G", count: 1 },
    ]);
  });
});

describe("benchmark URL state", () => {
  it("round-trips non-default values and omits defaults", () => {
    expect(serializeViewState(DEFAULT_VIEW_STATE)).toBe("");
    const state = {
      ...DEFAULT_VIEW_STATE,
      tab: "aggregates" as const,
      query: "qwen",
      hardware: "apple-m4-max-64gb",
      sort: "speed" as const,
      dir: "asc" as const,
    };
    expect(parseViewState(serializeViewState(state))).toEqual(state);
    expect(hasActiveFilters(state)).toBe(true);
  });

  it("ignores unknown enum values", () => {
    expect(parseViewState("tab=nope&sort=x&dir=up&platform=github")).toEqual(DEFAULT_VIEW_STATE);
  });
});

describe("fetchAllPages", () => {
  const source = Array.from({ length: 25 }, (_, i) => i);
  const pager =
    (count: number | null) =>
    async (from: number, to: number, withCount: boolean) => ({
      data: source.slice(from, to + 1),
      error: null,
      count: withCount ? count : null,
    });

  it("loads every page until the reported total", async () => {
    const res = await fetchAllPages(pager(25), { pageSize: 10 });
    expect(res.rows).toHaveLength(25);
    expect(res.total).toBe(25);
  });

  it("stops at the cap and reports the true total", async () => {
    const res = await fetchAllPages(pager(25), { pageSize: 10, cap: 15 });
    expect(res.rows).toHaveLength(15);
    expect(res.total).toBe(25);
  });

  it("falls back to short-page detection without a count", async () => {
    const res = await fetchAllPages(pager(null), { pageSize: 10 });
    expect(res.rows).toHaveLength(25);
  });

  it("surfaces query errors", async () => {
    await expect(
      fetchAllPages(async () => ({ data: null, error: { message: "boom" }, count: null })),
    ).rejects.toThrow("boom");
  });
});
