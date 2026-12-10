"use client";

import { ArrowDownWideNarrow, ArrowUpRight, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  CommunityAggregatesTable,
  CommunitySubmissionsTable,
  OfficialBenchmarksTable,
} from "@/components/site/benchmarks-tables";
import { isSupabaseBrowserConfigured } from "@/lib/supabase-browser";
import { fetchPublicBenchmarks } from "@/modules/community/client-api";
import type {
  PublicBenchmarkSubmission,
  PublicCommunityAggregate,
} from "@/modules/community/contracts";
import {
  fetchOfficialCatalogBrowser,
  type CatalogArtifactMeta,
  type OfficialBenchmarkEntry,
  type OfficialCatalogData,
} from "@/modules/community/official-catalog";

type SourceFilter = "all" | "official" | "community";
type SortKey = "pass_rate" | "speed" | "date";

interface BenchmarksViewProps {
  officialBenchmarks?: OfficialBenchmarkEntry[];
  artifactMeta?: Record<string, CatalogArtifactMeta>;
}

function normalizeHardwareKey(label: string): string {
  return (
    label
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "") || "unknown"
  );
}

function compareBySortKey(
  sortBy: SortKey,
  a: { passRate: number | null; speed: number | null; date: string },
  b: { passRate: number | null; speed: number | null; date: string },
): number {
  if (sortBy === "speed") {
    const diff = (b.speed ?? -1) - (a.speed ?? -1);
    if (Math.abs(diff) > 1e-9) return diff;
  } else if (sortBy === "date") {
    const diff = b.date.localeCompare(a.date);
    if (diff !== 0) return diff;
  }
  const rateDiff = (b.passRate ?? -1) - (a.passRate ?? -1);
  if (Math.abs(rateDiff) > 1e-9) return rateDiff;
  return (b.speed ?? -1) - (a.speed ?? -1);
}

export function BenchmarksView({
  officialBenchmarks = [],
  artifactMeta = {},
}: BenchmarksViewProps) {
  const configured = isSupabaseBrowserConfigured();
  const [loading, setLoading] = useState(configured);
  const [refreshedCatalog, setRefreshedCatalog] = useState<OfficialCatalogData | null>(null);
  const [aggregates, setAggregates] = useState<PublicCommunityAggregate[]>([]);
  const [submissions, setSubmissions] = useState<PublicBenchmarkSubmission[]>([]);
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [reasoningFilter, setReasoningFilter] = useState<"all" | "off" | "on">("all");
  const [hardwareFilter, setHardwareFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortKey>("pass_rate");
  const [error, setError] = useState<string | null>(null);

  const activeOfficialBenchmarks = refreshedCatalog?.benchmarks ?? officialBenchmarks;
  const activeArtifactMeta = refreshedCatalog?.artifactMeta ?? artifactMeta;

  useEffect(() => {
    let active = true;
    void fetchOfficialCatalogBrowser().then((fresh) => {
      if (!active || !fresh) return;
      setRefreshedCatalog(fresh);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!configured) {
      return;
    }
    let active = true;
    void fetchPublicBenchmarks()
      .then((res) => {
        if (!active) return;
        setAggregates(res.aggregates);
        setSubmissions(res.submissions);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "加载社区实测数据失败");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [configured]);

  const mergedArtifactMeta = useMemo(() => {
    const map: Record<string, CatalogArtifactMeta> = { ...activeArtifactMeta };
    for (const row of activeOfficialBenchmarks) {
      if (row.artifact_id && !map[row.artifact_id]) {
        map[row.artifact_id] = {
          title: row.model_title || row.artifact_id,
          quantization: row.quantization || "",
        };
      }
    }
    return map;
  }, [activeArtifactMeta, activeOfficialBenchmarks]);

  const artifactTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const [id, info] of Object.entries(mergedArtifactMeta)) {
      if (info.title) map.set(id, info.title);
    }
    return map;
  }, [mergedArtifactMeta]);

  const { hardwareOptions, canonicalHardwareKey, hardwareLabelByClass } = useMemo(() => {
    const aliasToCanonical = new Map<string, string>();
    const byKey = new Map<string, string>();
    const labelByClass: Record<string, string> = {};
    for (const row of activeOfficialBenchmarks) {
      if (row.hardware_label) {
        const key = normalizeHardwareKey(row.hardware_label);
        byKey.set(key, row.hardware_label);
        if (!labelByClass[key]) labelByClass[key] = row.hardware_label;
      }
    }
    for (const row of submissions) {
      const labelKey = row.hardware_label ? normalizeHardwareKey(row.hardware_label) : "";
      const canonical = labelKey || normalizeHardwareKey(row.hardware_class);
      if (row.hardware_class && row.hardware_label && !labelByClass[row.hardware_class]) {
        labelByClass[row.hardware_class] = row.hardware_label;
      }
      if (row.hardware_class && canonical) {
        aliasToCanonical.set(row.hardware_class, canonical);
        aliasToCanonical.set(normalizeHardwareKey(row.hardware_class), canonical);
      }
      if (canonical && !byKey.has(canonical)) {
        byKey.set(canonical, row.hardware_label || row.hardware_class);
      }
    }
    const resolveKey = (raw: string): string =>
      aliasToCanonical.get(raw) ??
      aliasToCanonical.get(normalizeHardwareKey(raw)) ??
      normalizeHardwareKey(raw);
    for (const row of aggregates) {
      if (row.hardware_class) {
        const canonical = resolveKey(row.hardware_class);
        if (!byKey.has(canonical)) {
          byKey.set(canonical, row.hardware_class);
        }
        if (!labelByClass[row.hardware_class] && byKey.has(canonical)) {
          labelByClass[row.hardware_class] = byKey.get(canonical)!;
        }
      }
    }
    const options = Array.from(byKey.entries())
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
    return { hardwareOptions: options, canonicalHardwareKey: resolveKey, hardwareLabelByClass: labelByClass };
  }, [activeOfficialBenchmarks, submissions, aggregates]);

  const filteredOfficial = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = activeOfficialBenchmarks.filter((row) => {
      if (reasoningFilter !== "all" && row.reasoning_mode !== reasoningFilter) return false;
      if (hardwareFilter !== "all" && canonicalHardwareKey(row.hardware_label) !== hardwareFilter) {
        return false;
      }
      if (!q) return true;
      return (
        row.artifact_id.toLowerCase().includes(q) ||
        row.model_title.toLowerCase().includes(q) ||
        row.quantization.toLowerCase().includes(q) ||
        row.hardware_label.toLowerCase().includes(q) ||
        row.engine.toLowerCase().includes(q) ||
        row.backend.toLowerCase().includes(q) ||
        row.suite.toLowerCase().includes(q)
      );
    });
    return [...matched].sort((a, b) =>
      compareBySortKey(
        sortBy,
        { passRate: a.pass_rate, speed: a.speed_tps, date: a.measured_at },
        { passRate: b.pass_rate, speed: b.speed_tps, date: b.measured_at },
      ),
    );
  }, [activeOfficialBenchmarks, canonicalHardwareKey, query, reasoningFilter, hardwareFilter, sortBy]);

  const filteredAggs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = aggregates.filter((row) => {
      if (reasoningFilter !== "all" && row.reasoning_mode !== reasoningFilter) return false;
      if (hardwareFilter !== "all" && canonicalHardwareKey(row.hardware_class) !== hardwareFilter) {
        return false;
      }
      if (!q) return true;
      const title = artifactTitleMap.get(row.artifact_id) ?? "";
      return (
        row.artifact_id.toLowerCase().includes(q) ||
        title.toLowerCase().includes(q) ||
        row.hardware_class.toLowerCase().includes(q) ||
        row.engine.toLowerCase().includes(q) ||
        row.backend.toLowerCase().includes(q) ||
        row.suite.toLowerCase().includes(q)
      );
    });
    return [...matched].sort((a, b) =>
      compareBySortKey(
        sortBy,
        { passRate: a.median_pass_rate, speed: a.median_tps, date: a.updated_at },
        { passRate: b.median_pass_rate, speed: b.median_tps, date: b.updated_at },
      ),
    );
  }, [aggregates, artifactTitleMap, canonicalHardwareKey, query, reasoningFilter, hardwareFilter, sortBy]);

  const filteredSubs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = submissions.filter((row) => {
      if (reasoningFilter !== "all" && row.reasoning_mode !== reasoningFilter) return false;
      if (
        hardwareFilter !== "all" &&
        canonicalHardwareKey(row.hardware_label || row.hardware_class) !== hardwareFilter
      ) {
        return false;
      }
      if (!q) return true;
      const title = artifactTitleMap.get(row.artifact_id) ?? "";
      return (
        row.artifact_id.toLowerCase().includes(q) ||
        title.toLowerCase().includes(q) ||
        row.hardware_label.toLowerCase().includes(q) ||
        row.engine.toLowerCase().includes(q) ||
        row.backend.toLowerCase().includes(q) ||
        (row.submitter_login ?? "").toLowerCase().includes(q)
      );
    });
    return [...matched].sort((a, b) =>
      compareBySortKey(
        sortBy,
        { passRate: a.pass_rate, speed: a.speed_tps, date: a.verified_at || a.created_at },
        { passRate: b.pass_rate, speed: b.speed_tps, date: b.verified_at || b.created_at },
      ),
    );
  }, [submissions, artifactTitleMap, canonicalHardwareKey, query, reasoningFilter, hardwareFilter, sortBy]);

  const showOfficial = sourceFilter === "all" || sourceFilter === "official";
  const showCommunity = sourceFilter === "all" || sourceFilter === "community";

  const summary = useMemo(() => {
    const models = new Set<string>();
    const visibleHw = new Set<string>();
    let bestPass: { rate: number; label: string } | null = null;
    let bestSpeed: { tps: number; label: string } | null = null;
    const officialVisible = showOfficial ? filteredOfficial : [];
    const communityVisible = showCommunity ? filteredSubs : [];

    for (const row of officialVisible) {
      const modelKey = row.model_title || row.artifact_id;
      models.add(modelKey);
      if (row.hardware_label) visibleHw.add(canonicalHardwareKey(row.hardware_label));
      if (row.pass_rate !== null && (!bestPass || row.pass_rate > bestPass.rate)) {
        bestPass = { rate: row.pass_rate, label: modelKey };
      }
      if (row.speed_tps !== null && (!bestSpeed || row.speed_tps > bestSpeed.tps)) {
        bestSpeed = { tps: row.speed_tps, label: modelKey };
      }
    }
    for (const row of communityVisible) {
      const modelKey = artifactTitleMap.get(row.artifact_id) ?? row.artifact_id;
      models.add(modelKey);
      if (row.hardware_label || row.hardware_class) {
        visibleHw.add(canonicalHardwareKey(row.hardware_label || row.hardware_class));
      }
      if (row.pass_rate !== null && (!bestPass || row.pass_rate > bestPass.rate)) {
        bestPass = { rate: row.pass_rate, label: modelKey };
      }
      if (row.speed_tps !== null && (!bestSpeed || row.speed_tps > bestSpeed.tps)) {
        bestSpeed = { tps: row.speed_tps, label: modelKey };
      }
    }
    return {
      officialCount: officialVisible.length,
      communityCount: communityVisible.length,
      totalRuns: officialVisible.length + communityVisible.length,
      modelCount: models.size,
      hardwareCount: visibleHw.size,
      bestPass,
      bestSpeed,
    };
  }, [showOfficial, showCommunity, filteredOfficial, filteredSubs, artifactTitleMap, canonicalHardwareKey]);

  const hasFilters =
    query.trim() !== "" ||
    sourceFilter !== "all" ||
    reasoningFilter !== "all" ||
    hardwareFilter !== "all";

  return (
    <div className="space-y-10">
      <dl className="grid grid-cols-2 border-y border-rule-strong sm:grid-cols-4 sm:divide-x sm:divide-rule">
        <div className="py-4 pr-4 sm:px-5 sm:first:pl-0">
          <dt className="font-mono text-[11px] tracking-[0.12em] text-ink-3">收录实测</dt>
          <dd className="mt-1.5 font-mono text-2xl tabular-nums text-ink">{summary.totalRuns}</dd>
          <p className="mt-1 font-mono text-[11px] text-ink-3">
            官方 {summary.officialCount} · 社区 {summary.communityCount}
          </p>
        </div>
        <div className="border-l border-rule py-4 pl-4 sm:border-l-0 sm:px-5">
          <dt className="font-mono text-[11px] tracking-[0.12em] text-ink-3">覆盖模型</dt>
          <dd className="mt-1.5 font-mono text-2xl tabular-nums text-ink">{summary.modelCount}</dd>
          <p className="mt-1 font-mono text-[11px] text-ink-3">
            {summary.hardwareCount} 种硬件环境
          </p>
        </div>
        <div className="border-t border-rule py-4 pr-4 sm:border-t-0 sm:px-5">
          <dt className="font-mono text-[11px] tracking-[0.12em] text-ink-3">最高通过率</dt>
          <dd className="mt-1.5 font-mono text-2xl tabular-nums text-seal">
            {summary.bestPass ? `${(summary.bestPass.rate * 100).toFixed(1)}%` : "—"}
          </dd>
          <p className="mt-1 truncate text-xs text-ink-2">
            {summary.bestPass ? summary.bestPass.label : "暂无记录"}
          </p>
        </div>
        <div className="border-l border-t border-rule py-4 pl-4 sm:border-l-0 sm:border-t-0 sm:pl-5">
          <dt className="font-mono text-[11px] tracking-[0.12em] text-ink-3">最高速度</dt>
          <dd className="mt-1.5 font-mono text-2xl tabular-nums text-ink">
            {summary.bestSpeed ? (
              <>
                {summary.bestSpeed.tps.toFixed(1)}
                <span className="ml-1 text-xs text-ink-3">tok/s</span>
              </>
            ) : (
              "—"
            )}
          </dd>
          <p className="mt-1 truncate text-xs text-ink-2">
            {summary.bestSpeed ? summary.bestSpeed.label : "暂无记录"}
          </p>
        </div>
      </dl>

      <div className="space-y-3 border-b border-rule-strong pb-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
              strokeWidth={1.5}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索模型、量化、硬件、引擎或贡献者..."
              className="h-9 w-full border border-ink bg-transparent pl-9 pr-3 text-sm text-ink placeholder:text-ink-3 focus:outline-2 focus:outline-offset-0 focus:outline-seal"
            />
          </div>
          {hardwareOptions.length > 1 && (
            <select
              aria-label="按硬件筛选"
              value={hardwareFilter}
              onChange={(e) => setHardwareFilter(e.target.value)}
              className="h-9 max-w-[220px] cursor-pointer border border-rule-strong bg-transparent px-3 font-mono text-xs text-ink focus:outline-2 focus:outline-seal"
            >
              <option value="all">全部硬件 ({hardwareOptions.length})</option>
              {hardwareOptions.map((hw) => (
                <option key={hw.key} value={hw.key}>
                  {hw.label}
                </option>
              ))}
            </select>
          )}
          <Link
            href="/me"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 border border-ink bg-ink px-4 font-mono text-xs text-paper no-underline transition-colors duration-100 hover:bg-transparent hover:text-ink"
          >
            管理我的提交
            <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pt-1 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex items-center gap-1">
              <span className="mr-1 text-[11px] tracking-[0.08em] text-ink-3">来源</span>
              {(
                [
                  ["all", "全部"],
                  ["official", "官方基线"],
                  ["community", "社区实测"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={sourceFilter === val}
                  onClick={() => setSourceFilter(val)}
                  className={
                    sourceFilter === val
                      ? "cursor-pointer bg-seal-tint px-2.5 py-1 text-ink transition-colors duration-150"
                      : "cursor-pointer px-2.5 py-1 text-ink-3 transition-colors duration-150 hover:text-ink"
                  }
                >
                  {label}
                </button>
              ))}
            </div>

            <span aria-hidden="true" className="hidden h-3.5 w-px bg-rule sm:inline-block" />

            <div className="flex items-center gap-1">
              <span className="mr-1 text-[11px] tracking-[0.08em] text-ink-3">推理</span>
              {(
                [
                  ["all", "不限"],
                  ["off", "关闭"],
                  ["on", "开启"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={reasoningFilter === mode}
                  onClick={() => setReasoningFilter(mode)}
                  className={
                    reasoningFilter === mode
                      ? "cursor-pointer bg-seal-tint px-2.5 py-1 text-ink transition-colors duration-150"
                      : "cursor-pointer px-2.5 py-1 text-ink-3 transition-colors duration-150 hover:text-ink"
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1">
            <ArrowDownWideNarrow
              aria-hidden="true"
              className="mr-1 h-3.5 w-3.5 text-ink-3"
              strokeWidth={1.5}
            />
            {(
              [
                ["pass_rate", "通过率"],
                ["speed", "速度"],
                ["date", "最新"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={sortBy === key}
                onClick={() => setSortBy(key)}
                className={
                  sortBy === key
                    ? "cursor-pointer bg-seal-tint px-2.5 py-1 text-ink transition-colors duration-150"
                    : "cursor-pointer px-2.5 py-1 text-ink-3 transition-colors duration-150 hover:text-ink"
                }
              >
                {label}
              </button>
            ))}
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSourceFilter("all");
                  setReasoningFilter("all");
                  setHardwareFilter("all");
                }}
                className="ml-2 cursor-pointer text-seal underline-offset-4 hover:underline"
              >
                重置
              </button>
            )}
          </div>
        </div>
      </div>

      {showOfficial && <OfficialBenchmarksTable rows={filteredOfficial} />}

      {showCommunity && (
        <>
          {!configured ? (
            <div className="border-y border-rule py-6 text-sm text-ink-2">
              当前环境未配置 Supabase 客户端变量，社区实测数据将在配置完成后自动加载。
            </div>
          ) : error ? (
            <div className="border border-red bg-red-tint p-4 text-sm text-red">{error}</div>
          ) : loading ? (
            <div className="border-y border-rule py-6 font-mono text-xs text-ink-3">
              正在加载社区实测数据...
            </div>
          ) : (
            <>
              <CommunityAggregatesTable
                rows={filteredAggs}
                artifactMeta={mergedArtifactMeta}
                hardwareLabels={hardwareLabelByClass}
              />
              <CommunitySubmissionsTable rows={filteredSubs} artifactMeta={mergedArtifactMeta} />
            </>
          )}
        </>
      )}
    </div>
  );
}
