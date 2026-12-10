"use client";

import { ArrowDownWideNarrow, ArrowUpRight, Search } from "lucide-react";
import Link from "next/link";

import { PlatformLogo } from "@/components/site/benchmarks-model-cells";
import type { ModelHostPlatform } from "@/modules/community/official-catalog";

export type SourceFilter = "all" | "official" | "community";
export type PlatformFilter = "all" | ModelHostPlatform;
export type ReasoningFilter = "all" | "off" | "on";
export type SortKey = "pass_rate" | "speed" | "date";

export interface BenchmarksSummaryStats {
  officialCount: number;
  communityCount: number;
  totalRuns: number;
  modelCount: number;
  hardwareCount: number;
  bestPass: { rate: number; label: string } | null;
  bestSpeed: { tps: number; label: string } | null;
}

export interface HardwareOption {
  key: string;
  label: string;
}

interface BenchmarksToolbarProps {
  summary: BenchmarksSummaryStats;
  query: string;
  onQueryChange: (value: string) => void;
  hardwareOptions: HardwareOption[];
  hardwareFilter: string;
  onHardwareFilterChange: (value: string) => void;
  sourceFilter: SourceFilter;
  onSourceFilterChange: (value: SourceFilter) => void;
  platformFilter: PlatformFilter;
  onPlatformFilterChange: (value: PlatformFilter) => void;
  reasoningFilter: ReasoningFilter;
  onReasoningFilterChange: (value: ReasoningFilter) => void;
  sortBy: SortKey;
  onSortByChange: (value: SortKey) => void;
  hasFilters: boolean;
  onResetFilters: () => void;
}

const CHIP_ACTIVE =
  "cursor-pointer bg-seal-tint px-2.5 py-1 text-ink transition-colors duration-150";
const CHIP_IDLE =
  "cursor-pointer px-2.5 py-1 text-ink-3 transition-colors duration-150 hover:text-ink";

export function BenchmarksToolbar({
  summary,
  query,
  onQueryChange,
  hardwareOptions,
  hardwareFilter,
  onHardwareFilterChange,
  sourceFilter,
  onSourceFilterChange,
  platformFilter,
  onPlatformFilterChange,
  reasoningFilter,
  onReasoningFilterChange,
  sortBy,
  onSortByChange,
  hasFilters,
  onResetFilters,
}: BenchmarksToolbarProps) {
  return (
    <>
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
          <p className="mt-1 font-mono text-[11px] text-ink-3">{summary.hardwareCount} 种硬件环境</p>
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
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="搜索模型、作者、仓库、平台（HF / ModelScope）、量化、硬件或引擎..."
              className="h-9 w-full border border-ink bg-transparent pl-9 pr-3 text-sm text-ink placeholder:text-ink-3 focus:outline-2 focus:outline-offset-0 focus:outline-seal"
            />
          </div>
          {hardwareOptions.length > 1 && (
            <select
              aria-label="按硬件筛选"
              value={hardwareFilter}
              onChange={(e) => onHardwareFilterChange(e.target.value)}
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
                  onClick={() => onSourceFilterChange(val)}
                  className={sourceFilter === val ? CHIP_ACTIVE : CHIP_IDLE}
                >
                  {label}
                </button>
              ))}
            </div>

            <span aria-hidden="true" className="hidden h-3.5 w-px bg-rule sm:inline-block" />

            <div className="flex items-center gap-1">
              <span className="mr-1 text-[11px] tracking-[0.08em] text-ink-3">平台</span>
              {(
                [
                  ["all", "全部"],
                  ["huggingface", "HF"],
                  ["modelscope", "ModelScope"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={platformFilter === val}
                  onClick={() => onPlatformFilterChange(val)}
                  className={`${platformFilter === val ? CHIP_ACTIVE : CHIP_IDLE} inline-flex items-center gap-1.5`}
                >
                  {val !== "all" ? <PlatformLogo platform={val} /> : null}
                  <span>{label}</span>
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
                  onClick={() => onReasoningFilterChange(mode)}
                  className={reasoningFilter === mode ? CHIP_ACTIVE : CHIP_IDLE}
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
                onClick={() => onSortByChange(key)}
                className={sortBy === key ? CHIP_ACTIVE : CHIP_IDLE}
              >
                {label}
              </button>
            ))}
            {hasFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="ml-2 cursor-pointer text-seal underline-offset-4 hover:underline"
              >
                重置
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
