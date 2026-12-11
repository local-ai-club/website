import {
  hasModelPlatform,
  matchesArtifactSearch,
  type ModelHostPlatform,
} from "@/modules/community/catalog-sources";
import type {
  PublicBenchmarkSubmission,
  PublicCommunityAggregate,
} from "@/modules/community/contracts";
import type {
  CatalogArtifactMeta,
  OfficialBenchmarkEntry,
} from "@/modules/community/official-catalog";

export type BenchmarkTab = "official" | "aggregates" | "submissions";
export type PlatformFilter = "all" | ModelHostPlatform;
export type ReasoningFilter = "all" | "off" | "on";
export type SortKey = "pass_rate" | "speed" | "date";
export type SortDir = "desc" | "asc";

export interface BenchmarkFilters {
  query: string;
  hardware: string;
  platform: PlatformFilter;
  reasoning: ReasoningFilter;
}

export interface BenchmarkSort {
  key: SortKey;
  dir: SortDir;
}

export interface BenchmarkRow {
  key: string;
  artifactId: string;
  meta?: CatalogArtifactMeta;
  hardwareKey: string;
  hardwareLabel: string;
  engine: string;
  backend: string;
  suite: string;
  bundleVersion: string;
  reasoningMode: "off" | "on";
  passRate: number | null;
  passed: number | null;
  total: number | null;
  speed: number | null;
  speedMetric: string;
  speedRange: string | null;
  date: string;
  submitter: string | null;
  sampleCount: number | null;
  contributorCount: number | null;
}

export interface BenchmarkGroup {
  key: string;
  lead: BenchmarkRow;
  rest: BenchmarkRow[];
}

export interface HardwareIndex {
  resolve: (raw: string) => string;
  label: (key: string) => string;
}

export function normalizeHardwareKey(label: string): string {
  return (
    label
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "") || "unknown"
  );
}

export function formatHardwareFallback(hardwareClass: string): string {
  return hardwareClass
    .split("-")
    .filter(Boolean)
    .map((part) => {
      if (/^\d+(gb|g)$/i.test(part)) return part.toUpperCase();
      if (/^(m\d+|rtx|gtx|rx|cpu|gpu)$/i.test(part)) return part.toUpperCase();
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(" ");
}

export function buildHardwareIndex(
  official: readonly OfficialBenchmarkEntry[],
  submissions: readonly PublicBenchmarkSubmission[],
  aggregates: readonly PublicCommunityAggregate[],
): HardwareIndex {
  const aliasToCanonical = new Map<string, string>();
  const labels = new Map<string, string>();

  for (const row of official) {
    if (!row.hardware_label) continue;
    const key = normalizeHardwareKey(row.hardware_label);
    if (!labels.has(key)) labels.set(key, row.hardware_label);
  }
  for (const row of submissions) {
    const source = row.hardware_label || row.hardware_class;
    if (!source) continue;
    const canonical = normalizeHardwareKey(source);
    if (row.hardware_class) {
      aliasToCanonical.set(row.hardware_class, canonical);
      aliasToCanonical.set(normalizeHardwareKey(row.hardware_class), canonical);
    }
    if (!labels.has(canonical)) {
      labels.set(canonical, row.hardware_label || formatHardwareFallback(row.hardware_class));
    }
  }

  const resolve = (raw: string): string =>
    aliasToCanonical.get(raw) ??
    aliasToCanonical.get(normalizeHardwareKey(raw)) ??
    normalizeHardwareKey(raw);

  for (const row of aggregates) {
    if (!row.hardware_class) continue;
    const canonical = resolve(row.hardware_class);
    if (!labels.has(canonical)) labels.set(canonical, formatHardwareFallback(row.hardware_class));
  }

  return { resolve, label: (key) => labels.get(key) ?? key };
}

export function officialToRow(row: OfficialBenchmarkEntry, hw: HardwareIndex): BenchmarkRow {
  const hardwareKey = hw.resolve(row.hardware_label);
  return {
    key: `official:${row.id}`,
    artifactId: row.artifact_id,
    meta: {
      title: row.model_title,
      quantization: row.quantization,
      model_publisher: row.model_publisher,
      artifact_publisher: row.artifact_publisher,
      sources: row.sources ?? [],
    },
    hardwareKey,
    hardwareLabel: row.hardware_label || hw.label(hardwareKey),
    engine: row.engine,
    backend: row.backend,
    suite: row.suite,
    bundleVersion: row.bundle_version,
    reasoningMode: row.reasoning_mode,
    passRate: row.pass_rate,
    passed: row.passed,
    total: row.total,
    speed: row.speed_tps,
    speedMetric: row.speed_metric,
    speedRange: null,
    date: row.measured_at,
    submitter: null,
    sampleCount: null,
    contributorCount: null,
  };
}

export function aggregateToRow(
  row: PublicCommunityAggregate,
  meta: CatalogArtifactMeta | undefined,
  hw: HardwareIndex,
): BenchmarkRow {
  const hardwareKey = hw.resolve(row.hardware_class);
  const speedRange =
    row.sample_count > 1 && row.p25_tps !== null && row.p75_tps !== null
      ? `${row.p25_tps.toFixed(0)}–${row.p75_tps.toFixed(0)}`
      : null;
  return {
    key: [
      "aggregate",
      row.artifact_id,
      row.hardware_class,
      row.engine,
      row.backend,
      row.suite,
      row.bundle_version,
      row.scorer_version,
      row.reasoning_mode,
      row.speed_metric,
    ].join("|"),
    artifactId: row.artifact_id,
    meta,
    hardwareKey,
    hardwareLabel: hw.label(hardwareKey),
    engine: row.engine,
    backend: row.backend,
    suite: row.suite,
    bundleVersion: row.bundle_version,
    reasoningMode: row.reasoning_mode,
    passRate: row.median_pass_rate,
    passed: null,
    total: null,
    speed: row.median_tps,
    speedMetric: row.speed_metric,
    speedRange,
    date: row.updated_at,
    submitter: null,
    sampleCount: row.sample_count,
    contributorCount: row.contributor_count,
  };
}

export function submissionToRow(
  row: PublicBenchmarkSubmission,
  meta: CatalogArtifactMeta | undefined,
  hw: HardwareIndex,
): BenchmarkRow {
  const hardwareKey = hw.resolve(row.hardware_label || row.hardware_class);
  return {
    key: `submission:${row.id}`,
    artifactId: row.artifact_id,
    meta,
    hardwareKey,
    hardwareLabel: row.hardware_label || hw.label(hardwareKey),
    engine: row.engine,
    backend: row.backend,
    suite: row.suite,
    bundleVersion: row.bundle_version,
    reasoningMode: row.reasoning_mode,
    passRate: row.pass_rate,
    passed: row.passed,
    total: row.total,
    speed: row.speed_tps,
    speedMetric: row.speed_metric,
    speedRange: null,
    date: row.verified_at || row.created_at,
    submitter: row.submitter_login,
    sampleCount: null,
    contributorCount: null,
  };
}

export function filterRows(rows: readonly BenchmarkRow[], filters: BenchmarkFilters): BenchmarkRow[] {
  const q = filters.query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.reasoning !== "all" && row.reasoningMode !== filters.reasoning) return false;
    if (filters.platform !== "all" && !hasModelPlatform(row.meta?.sources, filters.platform)) {
      return false;
    }
    if (filters.hardware !== "all" && row.hardwareKey !== filters.hardware) return false;
    if (!q) return true;
    if (matchesArtifactSearch(q, row.artifactId, row.meta)) return true;
    return [row.hardwareLabel, row.hardwareKey, row.engine, row.backend, row.suite, row.submitter ?? ""]
      .some((field) => field.toLowerCase().includes(q));
  });
}

function compareNullsLast(a: number | null, b: number | null, dir: SortDir): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  const diff = a - b;
  if (Math.abs(diff) < 1e-9) return 0;
  return dir === "asc" ? diff : -diff;
}

function dateValue(iso: string): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

function sortValue(row: BenchmarkRow, key: SortKey): number | null {
  if (key === "pass_rate") return row.passRate;
  if (key === "speed") return row.speed;
  return dateValue(row.date);
}

export function compareRows(sort: BenchmarkSort) {
  return (a: BenchmarkRow, b: BenchmarkRow): number =>
    compareNullsLast(sortValue(a, sort.key), sortValue(b, sort.key), sort.dir) ||
    compareNullsLast(a.passRate, b.passRate, "desc") ||
    compareNullsLast(a.speed, b.speed, "desc") ||
    a.key.localeCompare(b.key);
}

export function sortRows(rows: readonly BenchmarkRow[], sort: BenchmarkSort): BenchmarkRow[] {
  return [...rows].sort(compareRows(sort));
}

export function groupByArtifact(sortedRows: readonly BenchmarkRow[]): BenchmarkGroup[] {
  const groups = new Map<string, BenchmarkGroup>();
  for (const row of sortedRows) {
    const existing = groups.get(row.artifactId);
    if (existing) existing.rest.push(row);
    else groups.set(row.artifactId, { key: row.artifactId, lead: row, rest: [] });
  }
  return Array.from(groups.values());
}

export function toSingletonGroups(rows: readonly BenchmarkRow[]): BenchmarkGroup[] {
  return rows.map((row) => ({ key: row.key, lead: row, rest: [] }));
}

export function modelLabel(row: BenchmarkRow): string {
  return row.meta?.title || row.artifactId;
}

export interface BenchmarkSummary {
  officialCount: number;
  communityCount: number;
  totalRuns: number;
  modelCount: number;
  hardwareCount: number;
  bestPass: { rate: number; label: string; hardware: string } | null;
  bestSpeed: { tps: number; label: string; hardware: string } | null;
}

export function summarize(
  official: readonly BenchmarkRow[],
  community: readonly BenchmarkRow[],
): BenchmarkSummary {
  const models = new Set<string>();
  const hardware = new Set<string>();
  let bestPass: BenchmarkSummary["bestPass"] = null;
  let bestSpeed: BenchmarkSummary["bestSpeed"] = null;
  for (const row of [...official, ...community]) {
    const label = modelLabel(row);
    models.add(label);
    hardware.add(row.hardwareKey);
    if (row.passRate !== null && (!bestPass || row.passRate > bestPass.rate)) {
      bestPass = { rate: row.passRate, label, hardware: row.hardwareLabel };
    }
    if (row.speed !== null && (!bestSpeed || row.speed > bestSpeed.tps)) {
      bestSpeed = { tps: row.speed, label, hardware: row.hardwareLabel };
    }
  }
  return {
    officialCount: official.length,
    communityCount: community.length,
    totalRuns: official.length + community.length,
    modelCount: models.size,
    hardwareCount: hardware.size,
    bestPass,
    bestSpeed,
  };
}

export interface HardwareOption {
  key: string;
  label: string;
  count: number;
}

export function hardwareOptions(
  rows: readonly BenchmarkRow[],
  hw: HardwareIndex,
  fallbackRows: readonly BenchmarkRow[] = [],
): HardwareOption[] {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.hardwareKey, (counts.get(row.hardwareKey) ?? 0) + 1);
  const fallbackCounts = new Map<string, number>();
  for (const row of fallbackRows) {
    if (counts.has(row.hardwareKey)) continue;
    fallbackCounts.set(row.hardwareKey, (fallbackCounts.get(row.hardwareKey) ?? 0) + 1);
  }
  return [...counts.entries(), ...fallbackCounts.entries()]
    .map(([key, count]) => ({ key, label: hw.label(key), count }))
    .sort((a, b) => a.label.localeCompare(b.label));
}
