import Link from "next/link";

import type { BenchmarkRow, BenchmarkTab } from "@/modules/community/benchmark-rows";

export function formatDateCell(iso: string): string {
  return iso ? iso.slice(0, 10) : "—";
}

export function PassRateBlock({ row }: { row: BenchmarkRow }) {
  const pct = row.passRate !== null ? Math.min(100, Math.max(0, row.passRate * 100)) : null;
  if (pct === null) return <span className="font-mono text-xs text-ink-3">—</span>;
  return (
    <div className="w-28">
      <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
        <span className="text-sm text-ink">{pct.toFixed(1)}%</span>
        {row.passed !== null && row.total !== null ? (
          <span className="text-[11px] text-ink-3">
            {row.passed}/{row.total}
          </span>
        ) : null}
      </div>
      <div className="mt-1.5 h-[2px] w-full bg-rule">
        <div className="h-full bg-seal" style={{ width: `${pct.toFixed(1)}%` }} />
      </div>
    </div>
  );
}

export function SpeedBlock({ row }: { row: BenchmarkRow }) {
  if (row.speed === null) return <span className="font-mono text-xs text-ink-3">—</span>;
  return (
    <div className="font-mono tabular-nums">
      <div className="text-sm text-ink">
        {row.speed.toFixed(1)}
        <span className="ml-1 text-[11px] text-ink-3">tok/s</span>
      </div>
      <div className="mt-0.5 text-[11px] text-ink-3">
        {row.speedMetric === "output_tps" ? "output" : "decode"}
        {row.speedRange ? ` · ${row.speedRange}` : ""}
      </div>
    </div>
  );
}

export function HardwareBlock({ row }: { row: BenchmarkRow }) {
  return (
    <div className="min-w-0">
      <div className="text-[13px] leading-snug text-ink-2">{row.hardwareLabel}</div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 font-mono text-[11px] text-ink-3">
        <span>
          {row.engine} · {row.backend}
        </span>
        <span aria-hidden="true">/</span>
        <span>
          {row.suite} {row.bundleVersion}
        </span>
        {row.reasoningMode === "on" && <span className="text-seal">· 推理 ON</span>}
      </div>
    </div>
  );
}

export function TrailingBlock({ row, kind }: { row: BenchmarkRow; kind: BenchmarkTab }) {
  if (kind === "official") {
    return <span className="font-mono text-xs tabular-nums text-ink-3">{formatDateCell(row.date)}</span>;
  }
  return (
    <div className="font-mono tabular-nums">
      <div className="text-xs">
        {kind === "aggregates" ? (
          <span className="text-seal">
            n={row.sampleCount ?? 0} · {row.contributorCount ?? 0} 人
          </span>
        ) : row.submitter ? (
          <Link
            href={`/u?login=${encodeURIComponent(row.submitter)}` as "/u"}
            className="text-seal no-underline hover:underline"
          >
            @{row.submitter}
          </Link>
        ) : (
          <span className="text-ink-3">匿名贡献者</span>
        )}
      </div>
      <div className="mt-0.5 text-[11px] text-ink-3">{formatDateCell(row.date)}</div>
    </div>
  );
}
