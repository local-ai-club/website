import Link from "next/link";

import type {
  PublicBenchmarkSubmission,
  PublicCommunityAggregate,
} from "@/modules/community/contracts";
import type { OfficialBenchmarkEntry } from "@/modules/community/official-catalog";

function formatRank(index: number): string {
  return String(index + 1).padStart(2, "0");
}

function formatMetricShort(metric: string): string {
  return metric === "output_tps" ? "output" : "decode";
}

function formatDateCell(iso: string): string {
  return iso ? iso.slice(0, 10) : "—";
}

export function OfficialBenchmarksTable({ rows }: { rows: OfficialBenchmarkEntry[] }) {
  return (
    <section>
      <div className="mb-4 flex flex-col gap-1 border-b border-rule-strong pb-2 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 className="text-[22px] font-normal leading-[28px] tracking-[-0.02em] text-ink">
          官方目录基线实测
        </h2>
        <span className="font-mono text-xs tracking-[0.08em] text-ink-3">
          共 {rows.length} 条 · 同步自 R2 官方目录
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="border-y border-rule py-10 text-sm text-ink-2">
          没有符合当前条件的官方基线实测记录。
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border-y border-ink text-left text-sm">
            <thead>
              <tr className="border-b border-rule-strong font-mono text-[11px] tracking-[0.12em] text-ink-3">
                <th className="w-10 whitespace-nowrap py-2.5 pl-1 pr-3 font-normal">#</th>
                <th className="whitespace-nowrap py-2.5 pr-4 font-normal">模型 / 量化</th>
                <th className="whitespace-nowrap py-2.5 pr-4 font-normal">硬件与运行环境</th>
                <th className="w-40 whitespace-nowrap py-2.5 pr-5 text-right font-normal">
                  通过率
                </th>
                <th className="w-32 whitespace-nowrap py-2.5 pr-5 text-right font-normal">速度</th>
                <th className="w-28 whitespace-nowrap py-2.5 pr-1 text-right font-normal">
                  实测日期
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
                const pct =
                  row.pass_rate !== null
                    ? Math.min(100, Math.max(0, row.pass_rate * 100))
                    : null;
                return (
                  <tr
                    key={row.id}
                    className="border-b border-rule transition-colors duration-150 last:border-b-0 hover:bg-seal-tint/30"
                  >
                    <td
                      className={`whitespace-nowrap py-3.5 pl-1 pr-3 align-top font-mono text-xs tabular-nums ${
                        idx < 3 ? "text-seal" : "text-ink-3"
                      }`}
                    >
                      {formatRank(idx)}
                    </td>
                    <td className="min-w-[230px] py-3.5 pr-4 align-top">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-[15px] leading-snug text-ink">{row.model_title}</span>
                        {row.quantization ? (
                          <span className="bg-seal-tint/60 px-1.5 py-0.5 font-mono text-[11px] leading-none text-ink-2">
                            {row.quantization}
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-ink-3">{row.artifact_id}</div>
                    </td>
                    <td className="py-3.5 pr-4 align-top">
                      <div className="whitespace-nowrap text-[13px] leading-snug text-ink-2">
                        {row.hardware_label}
                      </div>
                      <div className="mt-1 flex items-center gap-2 whitespace-nowrap font-mono text-[11px] text-ink-3">
                        <span>
                          {row.engine} · {row.backend}
                        </span>
                        <span aria-hidden="true">/</span>
                        <span>
                          {row.suite} {row.bundle_version}
                        </span>
                        {row.reasoning_mode === "on" && (
                          <span className="text-seal">· 推理 ON</span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-5 text-right align-top">
                      {pct !== null ? (
                        <div className="ml-auto w-32">
                          <div className="flex items-baseline justify-end gap-1.5 font-mono tabular-nums">
                            <span className="text-sm text-ink">{pct.toFixed(1)}%</span>
                            {row.passed !== null && row.total !== null ? (
                              <span className="text-[11px] text-ink-3">
                                {row.passed}/{row.total}
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-1.5 h-[2px] w-full bg-rule">
                            <div
                              className="h-full bg-seal"
                              style={{ width: `${pct.toFixed(1)}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="font-mono text-xs text-ink-3">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-5 text-right align-top font-mono tabular-nums">
                      {row.speed_tps !== null ? (
                        <>
                          <div className="text-sm text-ink">
                            {row.speed_tps.toFixed(1)}
                            <span className="ml-1 text-[11px] text-ink-3">tok/s</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-ink-3">
                            {formatMetricShort(row.speed_metric)}
                          </div>
                        </>
                      ) : (
                        <span className="text-xs text-ink-3">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-1 text-right align-top font-mono text-xs tabular-nums text-ink-3">
                      {formatDateCell(row.measured_at)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function CommunityAggregatesTable({ rows }: { rows: PublicCommunityAggregate[] }) {
  return (
    <section>
      <div className="mb-4 flex flex-col gap-1 border-b border-rule-strong pb-2 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 className="text-[22px] font-normal leading-[28px] tracking-[-0.02em] text-ink">
          社区同硬件聚合中位数
        </h2>
        <span className="font-mono text-xs tracking-[0.08em] text-ink-3">
          共 {rows.length} 个分桶 · 实时汇总
        </span>
      </div>
      {rows.length === 0 ? (
        <p className="border-b border-rule pb-6 text-sm text-ink-2">
          暂无已收录的社区聚合实测。在 InferYard Studio 或 CLI 登录并分享已封存测评后，经核实即可在此分桶汇总。
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border-y border-ink text-left text-sm">
            <thead>
              <tr className="border-b border-rule-strong font-mono text-[11px] tracking-[0.12em] text-ink-3">
                <th className="whitespace-nowrap py-2.5 pl-1 pr-4 font-normal">模型制品</th>
                <th className="whitespace-nowrap py-2.5 pr-4 font-normal">硬件档位与环境</th>
                <th className="whitespace-nowrap py-2.5 pr-5 text-right font-normal">中位通过率</th>
                <th className="whitespace-nowrap py-2.5 pr-5 text-right font-normal">中位速度</th>
                <th className="whitespace-nowrap py-2.5 pr-1 text-right font-normal">
                  样本 / 贡献者
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const key = [
                  row.artifact_id,
                  row.hardware_class,
                  row.engine,
                  row.backend,
                  row.suite,
                  row.bundle_version,
                  row.scorer_version,
                  row.reasoning_mode,
                  row.speed_metric,
                ].join("|");
                return (
                  <tr
                    key={key}
                    className="border-b border-rule transition-colors duration-150 last:border-b-0 hover:bg-seal-tint/30"
                  >
                    <td className="whitespace-nowrap py-3.5 pl-1 pr-4 font-mono text-xs text-ink">
                      {row.artifact_id}
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="whitespace-nowrap font-mono text-xs text-ink-2">
                        {row.hardware_class}
                      </div>
                      <div className="mt-0.5 whitespace-nowrap font-mono text-[11px] text-ink-3">
                        {row.engine} · {row.backend} / {row.suite} {row.bundle_version}
                        {row.reasoning_mode === "on" && (
                          <span className="ml-1.5 text-seal">· 推理 ON</span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-5 text-right font-mono text-sm tabular-nums text-ink">
                      {row.median_pass_rate !== null
                        ? `${(row.median_pass_rate * 100).toFixed(1)}%`
                        : "—"}
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-5 text-right font-mono tabular-nums">
                      {row.median_tps !== null ? (
                        <>
                          <div className="text-sm text-ink">
                            {row.median_tps.toFixed(1)}
                            <span className="ml-1 text-[11px] text-ink-3">tok/s</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-ink-3">
                            {formatMetricShort(row.speed_metric)}
                          </div>
                        </>
                      ) : (
                        <span className="text-xs text-ink-3">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap py-3.5 pr-1 text-right font-mono text-xs tabular-nums text-seal">
                      n={row.sample_count} · {row.contributor_count} 人
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function CommunitySubmissionsTable({ rows }: { rows: PublicBenchmarkSubmission[] }) {
  return (
    <section>
      <div className="mb-4 flex flex-col gap-1 border-b border-rule-strong pb-2 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 className="text-[22px] font-normal leading-[28px] tracking-[-0.02em] text-ink">
          最新收录社区实测
        </h2>
        <span className="font-mono text-xs tracking-[0.08em] text-ink-3">共 {rows.length} 条</span>
      </div>
      {rows.length === 0 ? (
        <p className="border-b border-rule pb-6 text-sm text-ink-2">
          暂无已收录的社区单条实测记录。
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border-y border-ink text-left text-sm">
            <thead>
              <tr className="border-b border-rule-strong font-mono text-[11px] tracking-[0.12em] text-ink-3">
                <th className="whitespace-nowrap py-2.5 pl-1 pr-4 font-normal">模型制品</th>
                <th className="whitespace-nowrap py-2.5 pr-4 font-normal">硬件与引擎</th>
                <th className="whitespace-nowrap py-2.5 pr-5 text-right font-normal">通过率</th>
                <th className="whitespace-nowrap py-2.5 pr-5 text-right font-normal">速度</th>
                <th className="whitespace-nowrap py-2.5 pr-4 font-normal">贡献者</th>
                <th className="whitespace-nowrap py-2.5 pr-1 text-right font-normal">核实日期</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-rule transition-colors duration-150 last:border-b-0 hover:bg-seal-tint/30"
                >
                  <td className="whitespace-nowrap py-3.5 pl-1 pr-4 font-mono text-xs text-ink">
                    {row.artifact_id}
                  </td>
                  <td className="py-3.5 pr-4">
                    <div className="whitespace-nowrap text-[13px] text-ink-2">
                      {row.hardware_label}
                    </div>
                    <div className="mt-0.5 whitespace-nowrap font-mono text-[11px] text-ink-3">
                      {row.engine} · {row.backend}
                    </div>
                  </td>
                  <td className="whitespace-nowrap py-3.5 pr-5 text-right font-mono text-sm tabular-nums text-ink">
                    {row.pass_rate !== null ? `${(row.pass_rate * 100).toFixed(1)}%` : "—"}
                  </td>
                  <td className="whitespace-nowrap py-3.5 pr-5 text-right font-mono tabular-nums">
                    {row.speed_tps !== null ? (
                      <>
                        <div className="text-sm text-ink">
                          {row.speed_tps.toFixed(1)}
                          <span className="ml-1 text-[11px] text-ink-3">tok/s</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-ink-3">
                          {formatMetricShort(row.speed_metric)}
                        </div>
                      </>
                    ) : (
                      <span className="text-xs text-ink-3">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap py-3.5 pr-4 font-mono text-xs">
                    {row.submitter_login ? (
                      <Link
                        href={`/u?login=${encodeURIComponent(row.submitter_login)}` as "/u"}
                        className="text-seal no-underline hover:underline"
                      >
                        @{row.submitter_login}
                      </Link>
                    ) : (
                      <span className="text-ink-3">匿名贡献者</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap py-3.5 pr-1 text-right font-mono text-xs tabular-nums text-ink-3">
                    {formatDateCell(row.verified_at || row.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
