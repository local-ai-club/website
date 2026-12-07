import Link from "next/link";
import { Suspense } from "react";

export const metadata = { title: "概览" };

import { DeployStaticButton } from "@/components/admin/deploy-static-button";
import { RunIngestButton } from "@/components/admin/run-ingest-button";
import { PageTitle } from "@/components/admin/form-layout";
import { ListSkeleton } from "@/components/ui/skeleton";
import { SectionHeading } from "@/components/ui/section-heading";
import { Tag } from "@/components/ui/tag";
import { ListRow } from "@/components/ui/list-row";
import { FEED_ITEM_STATUS_LABELS, FEED_ITEM_STATUSES } from "@/modules/content/contracts";
import { getQueueCounts, listIngestRuns, listQueueItems } from "@/modules/admin/queries";
import { requireAdmin } from "@/modules/admin-auth/session";
import { formatRelativeTime } from "@/lib/format";

type RunStats = {
  sourceCount?: number;
  sourcesOk?: number;
  fetched?: number;
  inserted?: number;
  duplicates?: number;
  pending?: number;
  autoApproved?: number;
  rejected?: number;
  starsRefreshed?: number;
};

async function OverviewBody() {
  await requireAdmin();
  const [counts, pending, runs] = await Promise.all([
    getQueueCounts(),
    listQueueItems({ status: "pending", page: 1 }),
    listIngestRuns(1),
  ]);
  const latest = runs[0];
  const stats = (latest?.stats ?? {}) as RunStats;

  return (
    <>
      <PageTitle title="概览" note="审核、维护、抓取" />

      <div className="mt-8 grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
        <section className="min-w-0">
          <SectionHeading
            title="待审池"
            note={pending.total > 0 ? `${pending.total} 条等人工判断，分数高的在前` : "没有等人工判断的内容"}
            actions={
              <Link href="/admin/queue" className="text-seal hover:underline">
                进入待审池
              </Link>
            }
          />
          {pending.items.length === 0 ? (
            <p className="border-b border-rule py-6 text-sm leading-relaxed text-ink-2">
              下一轮抓取跑完、有新的相关内容进来之后，会出现在这里。
            </p>
          ) : (
            <ul className="border-t border-rule">
              {pending.items.slice(0, 8).map((item) => (
                <ListRow
                  key={item.id}
                  href={`/admin/queue/${item.id}`}
                  title={item.titleZh ?? item.title}
                  folio={`分数 ${item.score}`}
                >
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <Tag tone="seal">{item.sourceName}</Tag>
                    <span className="line-clamp-1">{item.summaryZh || item.excerpt}</span>
                  </span>
                </ListRow>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-10">
          <section>
            <SectionHeading title="各状态数量" />
            <ul className="border-t border-rule">
              {FEED_ITEM_STATUSES.map((status) => (
                <ListRow
                  key={status}
                  size="sm"
                  href={`/admin/queue?status=${status}`}
                  title={FEED_ITEM_STATUS_LABELS[status]}
                  folio={counts[status]}
                />
              ))}
            </ul>
          </section>

          <section>
            <SectionHeading title="抓取" note="每日定时运行或手动触发" />
            <div className="mt-4">
              <RunIngestButton />
            </div>
          </section>

          <section>
            <SectionHeading title="线上发布" note="集中审核或下架后一键同步" />
            <div className="mt-4">
              <DeployStaticButton />
            </div>
          </section>

          <section>
            <SectionHeading
              title="最近一轮抓取"
              actions={
                <Link href="/admin/runs" className="text-seal hover:underline">
                  全部记录
                </Link>
              }
            />
            {latest ? (
              <dl className="mt-4 space-y-2 font-mono text-[13px] leading-6 text-ink-2">
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-3">时间</dt>
                  <dd>{formatRelativeTime(latest.startedAt)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-3">来源</dt>
                  <dd>
                    {stats.sourcesOk ?? 0} / {stats.sourceCount ?? 0} 正常
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-3">新写入</dt>
                  <dd>{stats.inserted ?? 0} 条</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-3">其中待审</dt>
                  <dd>{stats.pending ?? 0} 条</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-3">自动通过</dt>
                  <dd>{stats.autoApproved ?? 0} 条</dd>
                </div>
                {latest.error && <dt className="pt-1 text-red">有来源出错，详见抓取记录</dt>}
              </dl>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-ink-3">还没有跑过抓取。</p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

export default function AdminHomePage() {
  return (
    <Suspense fallback={<ListSkeleton rows={8} />}>
      <OverviewBody />
    </Suspense>
  );
}
