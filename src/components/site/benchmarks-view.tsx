"use client";

import { useEffect, useMemo, useState } from "react";

import {
  CommunityAggregatesTable,
  CommunitySubmissionsTable,
  OfficialBenchmarksTable,
} from "@/components/site/benchmarks-tables";
import {
  BenchmarksToolbar,
  type PlatformFilter,
  type ReasoningFilter,
  type SortKey,
  type SourceFilter,
} from "@/components/site/benchmarks-toolbar";
import { isSupabaseBrowserConfigured } from "@/lib/supabase-browser";
import { fetchPublicBenchmarks } from "@/modules/community/client-api";
import type {
  PublicBenchmarkSubmission,
  PublicCommunityAggregate,
} from "@/modules/community/contracts";
import {
  fetchOfficialCatalogBrowser,
  hasModelPlatform,
  matchesArtifactSearch,
  type CatalogArtifactMeta,
  type OfficialBenchmarkEntry,
  type OfficialCatalogData,
} from "@/modules/community/official-catalog";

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
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>("all");
  const [reasoningFilter, setReasoningFilter] = useState<ReasoningFilter>("all");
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
          model_publisher: row.model_publisher || "",
          artifact_publisher: row.artifact_publisher || "",
          sources: row.sources ?? [],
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
    return {
      hardwareOptions: options,
      canonicalHardwareKey: resolveKey,
      hardwareLabelByClass: labelByClass,
    };
  }, [activeOfficialBenchmarks, submissions, aggregates]);

  const filteredOfficial = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = activeOfficialBenchmarks.filter((row) => {
      if (reasoningFilter !== "all" && row.reasoning_mode !== reasoningFilter) return false;
      if (platformFilter !== "all" && !hasModelPlatform(row.sources, platformFilter)) return false;
      if (hardwareFilter !== "all" && canonicalHardwareKey(row.hardware_label) !== hardwareFilter) {
        return false;
      }
      if (!q) return true;
      return (
        matchesArtifactSearch(q, row.artifact_id, {
          title: row.model_title,
          quantization: row.quantization,
          model_publisher: row.model_publisher,
          artifact_publisher: row.artifact_publisher,
          sources: row.sources,
        }) ||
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
  }, [
    activeOfficialBenchmarks,
    canonicalHardwareKey,
    query,
    platformFilter,
    reasoningFilter,
    hardwareFilter,
    sortBy,
  ]);

  const filteredAggs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = aggregates.filter((row) => {
      const meta = mergedArtifactMeta[row.artifact_id];
      if (reasoningFilter !== "all" && row.reasoning_mode !== reasoningFilter) return false;
      if (platformFilter !== "all" && !hasModelPlatform(meta?.sources, platformFilter)) return false;
      if (hardwareFilter !== "all" && canonicalHardwareKey(row.hardware_class) !== hardwareFilter) {
        return false;
      }
      if (!q) return true;
      return (
        matchesArtifactSearch(q, row.artifact_id, meta) ||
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
  }, [
    aggregates,
    mergedArtifactMeta,
    canonicalHardwareKey,
    query,
    platformFilter,
    reasoningFilter,
    hardwareFilter,
    sortBy,
  ]);

  const filteredSubs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = submissions.filter((row) => {
      const meta = mergedArtifactMeta[row.artifact_id];
      if (reasoningFilter !== "all" && row.reasoning_mode !== reasoningFilter) return false;
      if (platformFilter !== "all" && !hasModelPlatform(meta?.sources, platformFilter)) return false;
      if (
        hardwareFilter !== "all" &&
        canonicalHardwareKey(row.hardware_label || row.hardware_class) !== hardwareFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        matchesArtifactSearch(q, row.artifact_id, meta) ||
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
  }, [
    submissions,
    mergedArtifactMeta,
    canonicalHardwareKey,
    query,
    platformFilter,
    reasoningFilter,
    hardwareFilter,
    sortBy,
  ]);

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
  }, [
    showOfficial,
    showCommunity,
    filteredOfficial,
    filteredSubs,
    artifactTitleMap,
    canonicalHardwareKey,
  ]);

  const hasFilters =
    query.trim() !== "" ||
    sourceFilter !== "all" ||
    platformFilter !== "all" ||
    reasoningFilter !== "all" ||
    hardwareFilter !== "all";

  return (
    <div className="space-y-10">
      <BenchmarksToolbar
        summary={summary}
        query={query}
        onQueryChange={setQuery}
        hardwareOptions={hardwareOptions}
        hardwareFilter={hardwareFilter}
        onHardwareFilterChange={setHardwareFilter}
        sourceFilter={sourceFilter}
        onSourceFilterChange={setSourceFilter}
        platformFilter={platformFilter}
        onPlatformFilterChange={setPlatformFilter}
        reasoningFilter={reasoningFilter}
        onReasoningFilterChange={setReasoningFilter}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        hasFilters={hasFilters}
        onResetFilters={() => {
          setQuery("");
          setSourceFilter("all");
          setPlatformFilter("all");
          setReasoningFilter("all");
          setHardwareFilter("all");
        }}
      />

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
