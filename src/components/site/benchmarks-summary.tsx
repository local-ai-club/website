import type { ReactNode } from "react";

import type { BenchmarkSummary } from "@/modules/community/benchmark-rows";
import { formatBytes, formatLatency } from "@/modules/community/metric-format";

function Stat({
  label,
  value,
  note,
  title,
  accent = false,
}: {
  label: string;
  value: ReactNode;
  note: ReactNode;
  title?: string;
  accent?: boolean;
}) {
  return (
    <div className="min-w-0 bg-paper px-4 py-4 sm:px-5">
      <dt className="font-mono text-[11px] tracking-[0.12em] text-ink-3">{label}</dt>
      <dd className={`mt-1.5 font-mono text-2xl tabular-nums ${accent ? "text-seal" : "text-ink"}`}>{value}</dd>
      <p className="mt-1 truncate text-xs text-ink-2" title={title}>
        {note}
      </p>
    </div>
  );
}

function leaderNote(entry: { label: string; hardware: string } | null) {
  if (!entry) return { note: "暂无记录", title: undefined };
  return {
    note: (
      <>
        {entry.label}
        <span className="text-ink-3"> · {entry.hardware}</span>
      </>
    ),
    title: `${entry.label} · ${entry.hardware}`,
  };
}

function Unit({ children }: { children: ReactNode }) {
  return <span className="ml-1 text-xs text-ink-3">{children}</span>;
}

export function BenchmarksSummaryBar({ summary }: { summary: BenchmarkSummary }) {
  const pass = leaderNote(summary.bestPass);
  const speed = leaderNote(summary.bestSpeed);
  const memory = leaderNote(summary.lowestMemory);
  const latency = leaderNote(summary.bestLatency);
  const memoryParts = summary.lowestMemory
    ? [
        summary.lowestMemory.ram !== null ? `内存 ${formatBytes(summary.lowestMemory.ram)}` : null,
        summary.lowestMemory.vram !== null ? `显存 ${formatBytes(summary.lowestMemory.vram)}` : null,
      ].filter(Boolean)
    : [];
  const [memoryValue, memoryUnit] = summary.lowestMemory
    ? formatBytes(summary.lowestMemory.bytes).split(" ")
    : ["—", ""];
  const [latencyValue, latencyUnit] = summary.bestLatency
    ? formatLatency(summary.bestLatency.ms).split(" ")
    : ["—", ""];

  return (
    <dl className="grid grid-cols-2 gap-px border-y border-rule-strong bg-rule sm:grid-cols-3 xl:grid-cols-6">
      <Stat
        label="收录实测"
        value={summary.totalRuns}
        note={`官方 ${summary.officialCount} · 社区 ${summary.communityCount}`}
      />
      <Stat
        label="覆盖模型"
        value={summary.modelCount}
        note={`${summary.hardwareCount} 种硬件 · ${summary.engineCount} 种引擎 · ${summary.quantCount} 种量化`}
        title={`${summary.hardwareCount} 种硬件 · ${summary.engineCount} 种引擎 · ${summary.quantCount} 种量化`}
      />
      <Stat
        label="最高通过率"
        accent
        value={summary.bestPass ? `${(summary.bestPass.rate * 100).toFixed(1)}%` : "—"}
        note={pass.note}
        title={pass.title}
      />
      <Stat
        label="最高速度"
        value={
          summary.bestSpeed ? (
            <>
              {summary.bestSpeed.tps.toFixed(1)}
              <Unit>tok/s</Unit>
            </>
          ) : (
            "—"
          )
        }
        note={speed.note}
        title={speed.title}
      />
      <Stat
        label="最低资源占用"
        value={
          <>
            {memoryValue}
            {memoryUnit && <Unit>{memoryUnit}</Unit>}
          </>
        }
        note={memory.note}
        title={memory.title ? `${memory.title}${memoryParts.length ? ` · ${memoryParts.join(" + ")}` : ""}` : undefined}
      />
      <Stat
        label="最低延迟 P50"
        value={
          <>
            {latencyValue}
            {latencyUnit && <Unit>{latencyUnit}</Unit>}
          </>
        }
        note={latency.note}
        title={latency.title}
      />
    </dl>
  );
}
