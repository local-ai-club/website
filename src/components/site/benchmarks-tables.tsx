import Link from "next/link";

import {
  ModelAuthorCell,
  ModelHomepageCell,
} from "@/components/site/benchmarks-model-cells";
import type {
  PublicBenchmarkSubmission,
  PublicCommunityAggregate,
} from "@/modules/community/contracts";
import type {
  CatalogArtifactMeta,
  OfficialBenchmarkEntry,
} from "@/modules/community/official-catalog";

function formatRank(index: number): string {
  return String(index + 1).padStart(2, "0");
}

function formatMetricShort(metric: string): string {
  return metric === "output_tps" ? "output" : "decode";
}

function formatDateCell(iso: string): string {
  return iso ? iso.slice(0, 10) : "—";
}

function formatHardwareFallback(hardwareClass: string): string {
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

function PassRateCell({
  passRate,
  passed,
  total,
}: {
  passRate: number | null;
  passed?: number | null;
  total?: number | null;
}) {
  const pct = passRate !== null ? Math.min(100, Math.max(0, passRate * 100)) : null;
  return (
    <td className="w-36 whitespace-nowrap py-3.5 pr-4 text-right align-top">
      {pct !== null ? (
        <div className="ml-auto w-28">
          <div className="flex items-baseline justify-end gap-1.5 font-mono tabular-nums">
            <span className="text-sm text-ink">{pct.toFixed(1)}%</span>
            {passed !== undefined && passed !== null && total !== undefined && total !== null ? (
              <span className="text-[11px] text-ink-3">
                {passed}/{total}
              </span>
            ) : null}
          </div>
          <div className="mt-1.5 h-[2px] w-full bg-rule">
            <div className="h-full bg-seal" style={{ width: `${pct.toFixed(1)}%` }} />
          </div>
        </div>
      ) : (
        <span className="font-mono text-xs text-ink-3">—</span>
      )}
    </td>
  );
}

function SpeedCell({
  tps,
  metric,
  rangeHint,
}: {
  tps: number | null;
  metric: string;
  rangeHint?: string | null;
}) {
  return (
    <td className="w-32 whitespace-nowrap py-3.5 pr-4 text-right align-top font-mono tabular-nums">
      {tps !== null ? (
        <>
          <div className="text-sm text-ink">
            {tps.toFixed(1)}
            <span className="ml-1 text-[11px] text-ink-3">tok/s</span>
          </div>
          <div className="mt-0.5 text-[11px] text-ink-3">
            {formatMetricShort(metric)}
            {rangeHint ? ` · ${rangeHint}` : ""}
          </div>
        </>
      ) : (
        <span className="text-xs text-ink-3">—</span>
      )}
    </td>
  );
}

function SectionBar({ title, note }: { title: string; note: string }) {
  return (
    <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
      <h2 className="text-[22px] font-normal leading-[28px] tracking-[-0.02em] text-ink">{title}</h2>
      <span className="font-mono text-xs tracking-[0.08em] text-ink-3">{note}</span>
    </div>
  );
}

export function OfficialBenchmarksTable({ rows }: { rows: OfficialBenchmarkEntry[] }) {
  return (
    <section>
      <SectionBar title="官方目录基线实测" note={`共 ${rows.length} 条 · 同步自 R2 官方目录`} />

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
                <th className="whitespace-nowrap py-2.5 pr-4 font-normal">模型 / 作者</th>
                <th className="whitespace-nowrap py-2.5 pr-4 font-normal">模型主页</th>
                <th className="whitespace-nowrap py-2.5 pr-4 font-normal">硬件与运行环境</th>
                <th className="w-36 whitespace-nowrap py-2.5 pr-4 text-right font-normal">通过率</th>
                <th className="w-32 whitespace-nowrap py-2.5 pr-4 text-right font-normal">速度</th>
                <th className="w-28 whitespace-nowrap py-2.5 pr-1 text-right font-normal">实测日期</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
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
                  <ModelAuthorCell
                    artifactId={row.artifact_id}
                    title={row.model_title}
                    quantization={row.quantization}
                    modelPublisher={row.model_publisher}
                    artifactPublisher={row.artifact_publisher}
                    sources={row.sources}
                  />
                  <ModelHomepageCell sources={row.sources} />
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
                      {row.reasoning_mode === "on" && <span className="text-seal">· 推理 ON</span>}
                    </div>
                  </td>
                  <PassRateCell passRate={row.pass_rate} passed={row.passed} total={row.total} />
                  <SpeedCell tps={row.speed_tps} metric={row.speed_metric} />
                  <td className="w-28 whitespace-nowrap py-3.5 pr-1 text-right align-top font-mono text-xs tabular-nums text-ink-3">
                    {formatDateCell(row.measured_at)}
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

export function CommunityAggregatesTable({
  rows,
  artifactMeta = {},
  hardwareLabels = {},
}: {
  rows: PublicCommunityAggregate[];
  artifactMeta?: Record<string, CatalogArtifactMeta>;
  hardwareLabels?: Record<string, string>;
}) {
  return (
    <section>
      <SectionBar title="社区同硬件聚合中位数" note={`共 ${rows.length} 个分桶 · 实时汇总`} />

      {rows.length === 0 ? (
        <div className="border-y border-rule py-8 text-sm text-ink-2">
          暂无已收录的社区聚合实测。在 InferYard Studio 或 CLI 登录并分享已封存测评后，经核实即可在此分桶汇总。
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border-y border-ink text-left text-sm">
            <thead>
              <tr className="border-b border-rule-strong font-mono text-[11px] tracking-[0.12em] text-ink-3">
                <th className="w-10 whitespace-nowrap py-2.5 pl-1 pr-3 font-normal">#</th>
                <th className="whitespace-nowrap py-2.5 pr-4 font-normal">模型 / 作者</th>
                <th className="whitespace-nowrap py-2.5 pr-4 font-normal">模型主页</th>
                <th className="whitespace-nowrap py-2.5 pr-4 font-normal">硬件与运行环境</th>
                <th className="w-36 whitespace-nowrap py-2.5 pr-4 text-right font-normal">中位通过率</th>
                <th className="w-32 whitespace-nowrap py-2.5 pr-4 text-right font-normal">中位速度</th>
                <th className="w-28 whitespace-nowrap py-2.5 pr-1 text-right font-normal">样本 / 贡献者</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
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
                const meta = artifactMeta[row.artifact_id];
                const hwDisplay =
                  hardwareLabels[row.hardware_class] ?? formatHardwareFallback(row.hardware_class);
                const rangeHint =
                  row.sample_count > 1 && row.p25_tps !== null && row.p75_tps !== null
                    ? `${row.p25_tps.toFixed(0)}–${row.p75_tps.toFixed(0)}`
                    : null;
                return (
                  <tr
                    key={key}
                    className="border-b border-rule transition-colors duration-150 last:border-b-0 hover:bg-seal-tint/30"
                  >
                    <td
                      className={`whitespace-nowrap py-3.5 pl-1 pr-3 align-top font-mono text-xs tabular-nums ${
                        idx < 3 ? "text-seal" : "text-ink-3"
                      }`}
                    >
                      {formatRank(idx)}
                    </td>
                    <ModelAuthorCell
                      artifactId={row.artifact_id}
                      title={meta?.title}
                      quantization={meta?.quantization}
                      modelPublisher={meta?.model_publisher}
                      artifactPublisher={meta?.artifact_publisher}
                      sources={meta?.sources}
                    />
                    <ModelHomepageCell sources={meta?.sources} />
                    <td className="py-3.5 pr-4 align-top">
                      <div className="whitespace-nowrap text-[13px] leading-snug text-ink-2">
                        {hwDisplay}
                      </div>
                      <div className="mt-1 flex items-center gap-2 whitespace-nowrap font-mono text-[11px] text-ink-3">
                        <span>
                          {row.engine} · {row.backend}
                        </span>
                        <span aria-hidden="true">/</span>
                        <span>
                          {row.suite} {row.bundle_version}
                        </span>
                        {row.reasoning_mode === "on" && <span className="text-seal">· 推理 ON</span>}
                      </div>
                    </td>
                    <PassRateCell passRate={row.median_pass_rate} />
                    <SpeedCell tps={row.median_tps} metric={row.speed_metric} rangeHint={rangeHint} />
                    <td className="w-28 whitespace-nowrap py-3.5 pr-1 text-right align-top font-mono tabular-nums">
                      <div className="text-xs text-seal">
                        n={row.sample_count} · {row.contributor_count} 人
                      </div>
                      <div className="mt-0.5 text-[11px] text-ink-3">
                        {formatDateCell(row.updated_at)}
                      </div>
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

export function CommunitySubmissionsTable({
  rows,
  artifactMeta = {},
}: {
  rows: PublicBenchmarkSubmission[];
  artifactMeta?: Record<string, CatalogArtifactMeta>;
}) {
  return (
    <section>
      <SectionBar title="最新收录社区实测" note={`共 ${rows.length} 条`} />

      {rows.length === 0 ? (
        <div className="border-y border-rule py-8 text-sm text-ink-2">
          暂无已收录的社区单条实测记录。
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border-y border-ink text-left text-sm">
            <thead>
              <tr className="border-b border-rule-strong font-mono text-[11px] tracking-[0.12em] text-ink-3">
                <th className="w-10 whitespace-nowrap py-2.5 pl-1 pr-3 font-normal">#</th>
                <th className="whitespace-nowrap py-2.5 pr-4 font-normal">模型 / 作者</th>
                <th className="whitespace-nowrap py-2.5 pr-4 font-normal">模型主页</th>
                <th className="whitespace-nowrap py-2.5 pr-4 font-normal">硬件与运行环境</th>
                <th className="w-36 whitespace-nowrap py-2.5 pr-4 text-right font-normal">通过率</th>
                <th className="w-32 whitespace-nowrap py-2.5 pr-4 text-right font-normal">速度</th>
                <th className="w-28 whitespace-nowrap py-2.5 pr-1 text-right font-normal">贡献者 / 日期</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
                const meta = artifactMeta[row.artifact_id];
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
                    <ModelAuthorCell
                      artifactId={row.artifact_id}
                      title={meta?.title}
                      quantization={meta?.quantization}
                      modelPublisher={meta?.model_publisher}
                      artifactPublisher={meta?.artifact_publisher}
                      sources={meta?.sources}
                    />
                    <ModelHomepageCell sources={meta?.sources} />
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
                        {row.reasoning_mode === "on" && <span className="text-seal">· 推理 ON</span>}
                      </div>
                    </td>
                    <PassRateCell passRate={row.pass_rate} passed={row.passed} total={row.total} />
                    <SpeedCell tps={row.speed_tps} metric={row.speed_metric} />
                    <td className="w-28 whitespace-nowrap py-3.5 pr-1 text-right align-top font-mono tabular-nums">
                      <div className="text-xs">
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
                      </div>
                      <div className="mt-0.5 text-[11px] text-ink-3">
                        {formatDateCell(row.verified_at || row.created_at)}
                      </div>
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
