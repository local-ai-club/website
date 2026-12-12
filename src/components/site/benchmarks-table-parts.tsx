import { ArrowDown, ArrowUp, ChevronDown } from "lucide-react";

import { ModelIdentity } from "@/components/site/benchmarks-model-cells";
import type { GroupBy } from "@/modules/community/benchmark-dimensions";
import type {
  BenchmarkGroup,
  BenchmarkRow,
  BenchmarkSort,
  BenchmarkTab,
  SortKey,
} from "@/modules/community/benchmark-rows";

export type ResolvedGroupBy = Exclude<GroupBy, "auto">;

export interface ColumnLabels {
  pass: string;
  speed: string;
  memory: string;
  latency: string;
  trailing: string;
}

export const COLUMN_LABELS: Record<BenchmarkTab, ColumnLabels> = {
  official: { pass: "通过率", speed: "速度", memory: "内存 / 显存", latency: "延迟", trailing: "实测日期" },
  aggregates: {
    pass: "中位通过率",
    speed: "中位速度",
    memory: "中位内存 / 显存",
    latency: "中位延迟",
    trailing: "样本 / 更新",
  },
  submissions: { pass: "通过率", speed: "速度", memory: "内存 / 显存", latency: "延迟", trailing: "贡献者 / 日期" },
};

const DIMENSION_NOUN: Record<ResolvedGroupBy, string> = {
  model: "硬件 / 引擎配置",
  hardware: "同硬件记录",
  engine: "同引擎记录",
  quant: "同量化记录",
  none: "记录",
};

export const DIMENSION_PREVIEW = 3;

export function isDimensionGroup(groupBy: ResolvedGroupBy): boolean {
  return groupBy === "hardware" || groupBy === "engine" || groupBy === "quant";
}

export function visibleRows(group: BenchmarkGroup, open: boolean, groupBy: ResolvedGroupBy): BenchmarkRow[] {
  const all = [group.lead, ...group.rest];
  if (open) return all;
  return all.slice(0, isDimensionGroup(groupBy) ? DIMENSION_PREVIEW : 1);
}

export function hiddenCount(group: BenchmarkGroup, groupBy: ResolvedGroupBy): number {
  const total = group.rest.length + 1;
  return Math.max(0, total - (isDimensionGroup(groupBy) ? DIMENSION_PREVIEW : 1));
}

export function rankFor(
  groupBy: ResolvedGroupBy,
  showRank: boolean,
  groupIdx: number,
  rowIdx: number,
): number | null {
  if (groupBy === "hardware") return rowIdx;
  if (showRank && rowIdx === 0) return groupIdx;
  return null;
}

export function formatRank(index: number): string {
  return String(index + 1).padStart(2, "0");
}

export function rankClass(index: number): string {
  return index < 3 ? "text-seal" : "text-ink-3";
}

export function RowIdentity({ row }: { row: BenchmarkRow }) {
  return (
    <ModelIdentity
      artifactId={row.artifactId}
      title={row.meta?.title}
      quantization={row.meta?.quantization}
      modelPublisher={row.meta?.model_publisher}
      artifactPublisher={row.meta?.artifact_publisher}
      sources={row.meta?.sources}
    />
  );
}

export function ExpandToggle({
  count,
  expanded,
  groupBy,
  onToggle,
}: {
  count: number;
  expanded: boolean;
  groupBy: ResolvedGroupBy;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onToggle}
      className="mt-2 inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-ink-3 transition-colors duration-150 hover:text-seal"
    >
      <ChevronDown
        aria-hidden="true"
        className={`h-3.5 w-3.5 transition-transform duration-150 ${expanded ? "rotate-180" : ""}`}
        strokeWidth={1.5}
      />
      {expanded ? "收起" : `另有 ${count} 个${DIMENSION_NOUN[groupBy]}`}
    </button>
  );
}

export function GroupHeading({ group, groupBy }: { group: BenchmarkGroup; groupBy: ResolvedGroupBy }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="font-mono text-[11px] tracking-[0.12em] text-ink-3">
        {groupBy === "hardware" ? "硬件" : groupBy === "engine" ? "引擎" : "量化"}
      </span>
      <span className="text-[15px] text-ink">{group.label}</span>
      <span className="font-mono text-[11px] text-ink-3">{group.rest.length + 1} 条</span>
    </div>
  );
}

export function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
  className,
}: {
  label: string;
  sortKey: SortKey;
  sort: BenchmarkSort;
  onSort: (key: SortKey) => void;
  className: string;
}) {
  const active = sort.key === sortKey;
  const Icon = sort.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
      className={`whitespace-nowrap py-2.5 font-normal ${className}`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex cursor-pointer items-center gap-1 tracking-[0.12em] transition-colors duration-150 hover:text-ink ${
          active ? "text-ink" : ""
        }`}
      >
        {label}
        <Icon
          aria-hidden="true"
          className={`h-3 w-3 ${active ? "opacity-100" : "opacity-0"}`}
          strokeWidth={1.5}
        />
      </button>
    </th>
  );
}
