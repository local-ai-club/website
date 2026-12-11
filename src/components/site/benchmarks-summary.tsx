import type { BenchmarkSummary } from "@/modules/community/benchmark-rows";

export function BenchmarksSummaryBar({ summary }: { summary: BenchmarkSummary }) {
  return (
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
        <p
          className="mt-1 truncate text-xs text-ink-2"
          title={summary.bestPass ? `${summary.bestPass.label} · ${summary.bestPass.hardware}` : undefined}
        >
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
        <p
          className="mt-1 truncate text-xs text-ink-2"
          title={summary.bestSpeed ? `${summary.bestSpeed.label} · ${summary.bestSpeed.hardware}` : undefined}
        >
          {summary.bestSpeed ? (
            <>
              {summary.bestSpeed.label}
              <span className="text-ink-3"> · {summary.bestSpeed.hardware}</span>
            </>
          ) : (
            "暂无记录"
          )}
        </p>
      </div>
    </dl>
  );
}
