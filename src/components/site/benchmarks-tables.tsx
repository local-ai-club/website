import { ArrowDown, ArrowUp, ChevronDown } from "lucide-react";
import { useState } from "react";

import {
  HardwareBlock,
  PassRateBlock,
  SpeedBlock,
  TrailingBlock,
} from "@/components/site/benchmarks-cells";
import { ModelIdentity } from "@/components/site/benchmarks-model-cells";
import { Button } from "@/components/ui/button";
import type {
  BenchmarkGroup,
  BenchmarkRow,
  BenchmarkSort,
  BenchmarkTab,
  SortKey,
} from "@/modules/community/benchmark-rows";

export const BENCHMARK_PAGE_SIZE = 20;

const COLUMN_LABELS: Record<BenchmarkTab, { pass: string; speed: string; trailing: string }> = {
  official: { pass: "通过率", speed: "速度", trailing: "实测日期" },
  aggregates: { pass: "中位通过率", speed: "中位速度", trailing: "样本 / 更新" },
  submissions: { pass: "通过率", speed: "速度", trailing: "贡献者 / 日期" },
};

interface BenchmarkTableProps {
  kind: BenchmarkTab;
  groups: BenchmarkGroup[];
  showRank: boolean;
  sort: BenchmarkSort;
  onSort: (key: SortKey) => void;
  unit: string;
}

function formatRank(index: number): string {
  return String(index + 1).padStart(2, "0");
}

function rankClass(index: number): string {
  return index < 3 ? "text-seal" : "text-ink-3";
}

function RowIdentity({ row }: { row: BenchmarkRow }) {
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

function ExpandToggle({
  count,
  expanded,
  onToggle,
}: {
  count: number;
  expanded: boolean;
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
      {expanded ? "收起其他配置" : `另有 ${count} 个硬件 / 引擎配置`}
    </button>
  );
}

function SortHeader({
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

function DesktopTable({
  kind,
  groups,
  showRank,
  sort,
  onSort,
  expanded,
  onToggle,
}: Omit<BenchmarkTableProps, "unit"> & { expanded: Set<string>; onToggle: (key: string) => void }) {
  const labels = COLUMN_LABELS[kind];
  return (
    <div className="hidden overflow-x-auto @min-[52rem]:block">
      <table className="w-full border-collapse border-y border-ink text-left text-sm">
        <thead>
          <tr className="border-b border-rule-strong font-mono text-[11px] tracking-[0.12em] text-ink-3">
            {showRank && <th className="w-10 whitespace-nowrap py-2.5 pl-1 pr-3 font-normal">#</th>}
            <th className={`whitespace-nowrap py-2.5 pr-4 font-normal ${showRank ? "" : "pl-1"}`}>
              模型 / 作者
            </th>
            <th className="whitespace-nowrap py-2.5 pr-4 font-normal">硬件与运行环境</th>
            <SortHeader label={labels.pass} sortKey="pass_rate" sort={sort} onSort={onSort} className="w-36 pr-4" />
            <SortHeader label={labels.speed} sortKey="speed" sort={sort} onSort={onSort} className="w-32 pr-4" />
            <SortHeader label={labels.trailing} sortKey="date" sort={sort} onSort={onSort} className="w-32 pr-1" />
          </tr>
        </thead>
        <tbody>
          {groups.map((group, idx) => {
            const open = expanded.has(group.key);
            const rows = open ? [group.lead, ...group.rest] : [group.lead];
            return rows.map((row, subIdx) => {
              const isLead = subIdx === 0;
              return (
                <tr
                  key={row.key}
                  className={`border-b border-rule transition-colors duration-150 last:border-b-0 hover:bg-seal-tint/30 ${
                    isLead ? "" : "bg-seal-tint/10"
                  }`}
                >
                  {showRank && (
                    <td
                      className={`whitespace-nowrap py-3.5 pl-1 pr-3 align-top font-mono text-xs tabular-nums ${rankClass(idx)}`}
                    >
                      {isLead ? formatRank(idx) : ""}
                    </td>
                  )}
                  <td className={`min-w-[240px] py-3.5 pr-4 align-top ${showRank ? "" : "pl-1"}`}>
                    {isLead ? (
                      <>
                        <RowIdentity row={row} />
                        {group.rest.length > 0 && (
                          <ExpandToggle
                            count={group.rest.length}
                            expanded={open}
                            onToggle={() => onToggle(group.key)}
                          />
                        )}
                      </>
                    ) : (
                      <span className="pl-4 font-mono text-[11px] text-ink-3">↳ 同一模型</span>
                    )}
                  </td>
                  <td className="min-w-[200px] py-3.5 pr-4 align-top">
                    <HardwareBlock row={row} />
                  </td>
                  <td className="w-36 py-3.5 pr-4 align-top">
                    <PassRateBlock row={row} />
                  </td>
                  <td className="w-32 whitespace-nowrap py-3.5 pr-4 align-top">
                    <SpeedBlock row={row} />
                  </td>
                  <td className="w-32 whitespace-nowrap py-3.5 pr-1 align-top">
                    <TrailingBlock row={row} kind={kind} />
                  </td>
                </tr>
              );
            });
          })}
        </tbody>
      </table>
    </div>
  );
}

function MetricsRow({ row, kind }: { row: BenchmarkRow; kind: BenchmarkTab }) {
  const labels = COLUMN_LABELS[kind];
  return (
    <dl className="mt-3 grid grid-cols-3 gap-3">
      {(
        [
          [labels.pass, <PassRateBlock key="p" row={row} />],
          [labels.speed, <SpeedBlock key="s" row={row} />],
          [labels.trailing, <TrailingBlock key="t" row={row} kind={kind} />],
        ] as const
      ).map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="mb-1 font-mono text-[11px] tracking-[0.08em] text-ink-3">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function MobileCards({
  kind,
  groups,
  showRank,
  expanded,
  onToggle,
}: Pick<BenchmarkTableProps, "kind" | "groups" | "showRank"> & {
  expanded: Set<string>;
  onToggle: (key: string) => void;
}) {
  return (
    <ul className="border-y border-ink @min-[52rem]:hidden">
      {groups.map((group, idx) => {
        const open = expanded.has(group.key);
        return (
          <li key={group.key} className="border-b border-rule py-4 last:border-b-0">
            <div className="flex gap-3">
              {showRank && (
                <span className={`pt-0.5 font-mono text-xs tabular-nums ${rankClass(idx)}`}>
                  {formatRank(idx)}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <RowIdentity row={group.lead} />
                <div className="mt-3">
                  <HardwareBlock row={group.lead} />
                </div>
                <MetricsRow row={group.lead} kind={kind} />
                {group.rest.length > 0 && (
                  <>
                    <ExpandToggle
                      count={group.rest.length}
                      expanded={open}
                      onToggle={() => onToggle(group.key)}
                    />
                    {open && (
                      <ul className="mt-3 space-y-4 border-l border-rule pl-3">
                        {group.rest.map((row) => (
                          <li key={row.key}>
                            <HardwareBlock row={row} />
                            <MetricsRow row={row} kind={kind} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function BenchmarkTable({ kind, groups, showRank, sort, onSort, unit }: BenchmarkTableProps) {
  const [visible, setVisible] = useState(BENCHMARK_PAGE_SIZE);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const onToggle = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const shown = groups.slice(0, visible);
  const remaining = groups.length - shown.length;

  return (
    <div className="@container">
      <DesktopTable
        kind={kind}
        groups={shown}
        showRank={showRank}
        sort={sort}
        onSort={onSort}
        expanded={expanded}
        onToggle={onToggle}
      />
      <MobileCards
        kind={kind}
        groups={shown}
        showRank={showRank}
        expanded={expanded}
        onToggle={onToggle}
      />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-xs text-ink-3">
          已显示 {shown.length} / {groups.length} {unit}
        </span>
        {remaining > 0 && (
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => setVisible((v) => v + BENCHMARK_PAGE_SIZE)}>
              再显示 {Math.min(BENCHMARK_PAGE_SIZE, remaining)} {unit}
            </Button>
            {remaining > BENCHMARK_PAGE_SIZE && (
              <Button size="sm" variant="ghost" onClick={() => setVisible(groups.length)}>
                全部显示
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
