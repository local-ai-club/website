import Link from "next/link";
import { Suspense } from "react";

import {
  approveBenchmarkSubmissionAction,
  rejectBenchmarkSubmissionAction,
  setUserTrustLevelAction,
} from "@/app/admin/benchmark-actions";
import { PageTitle } from "@/components/admin/form-layout";
import { ListSkeleton } from "@/components/ui/skeleton";
import { asRoute } from "@/lib/routes";
import { requireAdmin } from "@/modules/admin-auth/session";
import {
  getBenchmarkStatusCounts,
  listAdminBenchmarkSubmissions,
} from "@/modules/community/admin-queries";
import {
  SUBMISSION_STATUSES,
  SUBMISSION_STATUS_LABEL,
  SUBMISSION_VISIBILITY_LABEL,
  type SubmissionStatus,
  type SubmissionVisibility,
} from "@/modules/community/contracts";

export const metadata = { title: "测评审核" };

function parseStatus(value: string | string[] | undefined): SubmissionStatus {
  const candidate = Array.isArray(value) ? value[0] : value;
  return SUBMISSION_STATUSES.includes(candidate as SubmissionStatus)
    ? (candidate as SubmissionStatus)
    : "pending";
}

async function BenchmarksAdminBody({
  searchParams,
}: Pick<PageProps<"/admin/benchmarks">, "searchParams">) {
  await requireAdmin();
  const params = await searchParams;
  const status = parseStatus(params.status);

  const [counts, items] = await Promise.all([
    getBenchmarkStatusCounts(),
    listAdminBenchmarkSubmissions(status),
  ]);

  return (
    <div className="space-y-6">
      <PageTitle
        title="社区测评审核"
        note="核对 InferYard 社区投稿的型号绑定、指标与用户信任等级；批准后立刻进入公开榜单视图。"
      />

      <nav aria-label="审核状态筛选" className="flex flex-wrap gap-2 border-b border-rule-strong pb-3">
        {SUBMISSION_STATUSES.map((tab) => {
          const active = tab === status;
          return (
            <Link
              key={tab}
              href={asRoute(`/admin/benchmarks?status=${tab}`)}
              className={
                active
                  ? "inline-flex h-9 items-center border border-seal bg-seal-tint px-3 font-mono text-xs text-ink no-underline"
                  : "inline-flex h-9 items-center border border-rule px-3 font-mono text-xs text-ink-3 no-underline hover:text-ink"
              }
            >
              {SUBMISSION_STATUS_LABEL[tab]} ({counts[tab]})
            </Link>
          );
        })}
      </nav>

      {items.length === 0 ? (
        <p className="border-b border-rule py-10 text-sm text-ink-2">当前状态下暂无测评投稿。</p>
      ) : (
        <div className="divide-y divide-rule border-t border-b border-rule">
          {items.map((row) => (
            <article key={row.id} className="space-y-3 py-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                  <span className="text-sm font-semibold text-ink">#{row.id} {row.artifactId}</span>
                  <span className="border border-rule px-1.5 py-0.5 text-ink-2">
                    {row.engine} / {row.backend}
                  </span>
                  <span className="border border-rule px-1.5 py-0.5 text-ink-3">
                    {row.suite}@{row.bundleVersion} · 推理:{row.reasoningMode}
                  </span>
                  {row.bindingConfidence === "unmatched_local" && (
                    <span className="border border-amber px-1.5 py-0.5 text-amber">
                      本地未匹配目录
                    </span>
                  )}
                </div>
                <span className="font-mono text-xs text-ink-3">
                  @{row.githubLogin} ({row.trustLevel}) ·{" "}
                  {SUBMISSION_VISIBILITY_LABEL[row.visibility as SubmissionVisibility]} ·{" "}
                  {row.createdAt.toISOString().slice(0, 10)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 border border-rule p-3 font-mono text-xs sm:grid-cols-4">
                <div>
                  <span className="text-ink-3">硬件：</span>
                  <span className="text-ink">{row.hardwareLabel}</span>
                </div>
                <div>
                  <span className="text-ink-3">速度：</span>
                  <span className="text-ink">
                    {row.speedTps !== null ? `${row.speedTps.toFixed(1)} tok/s` : "—"} ({row.speedMetric})
                  </span>
                </div>
                <div>
                  <span className="text-ink-3">通过率：</span>
                  <span className="text-ink">
                    {row.passRate !== null ? `${(row.passRate * 100).toFixed(1)}%` : "—"}
                    {row.passed !== null && row.total !== null ? ` (${row.passed}/${row.total})` : ""}
                  </span>
                </div>
                <div>
                  <span className="text-ink-3">备注：</span>
                  <span className="text-ink-2">{row.note || "无"}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {row.status !== "approved" && row.status !== "withdrawn" && (
                  <form action={approveBenchmarkSubmissionAction}>
                    <input type="hidden" name="id" value={row.id} />
                    <button
                      type="submit"
                      className="h-9 cursor-pointer border border-ink bg-ink px-4 font-mono text-xs text-paper hover:bg-transparent hover:text-ink"
                    >
                      批准收录
                    </button>
                  </form>
                )}

                {row.status !== "rejected" && row.status !== "withdrawn" && (
                  <form action={rejectBenchmarkSubmissionAction} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={row.id} />
                    <input
                      type="text"
                      name="reason"
                      maxLength={280}
                      placeholder="驳回说明（可选）"
                      className="h-9 border border-rule bg-transparent px-2.5 text-xs text-ink"
                    />
                    <button
                      type="submit"
                      className="h-9 cursor-pointer border border-red px-3 font-mono text-xs text-red hover:bg-red hover:text-paper"
                    >
                      驳回
                    </button>
                  </form>
                )}

                <form action={setUserTrustLevelAction} className="ml-auto flex items-center gap-2">
                  <input type="hidden" name="userId" value={row.userId} />
                  <select
                    name="trustLevel"
                    defaultValue={row.trustLevel}
                    className="h-9 border border-rule bg-transparent px-2 font-mono text-xs text-ink"
                  >
                    <option value="standard">standard</option>
                    <option value="trusted">trusted</option>
                    <option value="blocked">blocked</option>
                  </select>
                  <button
                    type="submit"
                    className="h-9 cursor-pointer border border-rule px-3 font-mono text-xs text-ink-2 hover:border-ink hover:text-ink"
                  >
                    更新信任等级
                  </button>
                </form>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminBenchmarksPage({ searchParams }: PageProps<"/admin/benchmarks">) {
  return (
    <Suspense fallback={<ListSkeleton rows={6} />}>
      <BenchmarksAdminBody searchParams={searchParams} />
    </Suspense>
  );
}
