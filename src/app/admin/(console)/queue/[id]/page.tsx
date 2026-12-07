import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { Suspense } from "react";

export const metadata = { title: "审核动态" };

import { ConfirmButton } from "@/components/admin/confirm-button";
import { EditHeader, EditLayout } from "@/components/admin/form-layout";
import { FeedItemForm } from "@/components/admin/feed-item-form";
import { Button, ButtonAnchor, ButtonLink } from "@/components/ui/button";
import { ArticleSkeleton } from "@/components/ui/skeleton";
import { SectionHeading } from "@/components/ui/section-heading";
import { Tag } from "@/components/ui/tag";
import { FEED_ITEM_STATUS_LABELS, FEED_ITEM_TYPE_LABELS } from "@/modules/content/contracts";
import { getQueueItem } from "@/modules/admin/queries";
import { requireAdmin } from "@/modules/admin-auth/session";
import { listTopics } from "@/modules/content/queries";
import { parseTriage, TRIAGE_VERDICT_LABELS, type TriageVerdict } from "@/modules/ingest/triage-schema";
import { deleteFeedItem, queueAction } from "@/app/admin/actions";
import { formatDateTime } from "@/lib/format";

const VERDICT_TONES: Record<TriageVerdict, "seal" | "amber" | "red"> = {
  approve: "seal",
  maybe: "amber",
  reject: "red",
};

async function ReviewBody({ id }: { id: number }) {
  await requireAdmin();
  const item = await getQueueItem(id);
  if (!item) notFound();

  const topicList = await listTopics();
  const topics = topicList.map((topic) => ({ slug: topic.slug, name: topic.name }));
  const matched = (item.raw?.matchedTerms as string[] | undefined) ?? [];
  const triage = parseTriage(item.raw);
  const statusTone =
    item.status === "approved" ? "seal" : item.status === "rejected" ? "red" : item.status === "archived" ? "neutral" : "amber";

  return (
    <>
      <EditHeader
        title={item.titleZh ?? item.title}
        meta={`${item.sourceName} · ${FEED_ITEM_TYPE_LABELS[item.itemType]} · 分数 ${item.score}${
          item.publishedAt ? ` · 发布于 ${formatDateTime(item.publishedAt)}` : ""
        }`}
        links={
          <>
            <ButtonAnchor href={item.url}>
              打开原文
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            </ButtonAnchor>
            <ButtonLink href="/admin/queue" variant="ghost">
              返回待审池
            </ButtonLink>
          </>
        }
      />

      <EditLayout
        form={<FeedItemForm item={item} topics={topics} />}
        side={
          <>
            <section>
              <SectionHeading title="状态" />
              <p className="mt-3">
                <Tag tone={statusTone}>{FEED_ITEM_STATUS_LABELS[item.status]}</Tag>
              </p>
              <form action={queueAction} className="mt-4 flex flex-col gap-2">
                {item.status !== "approved" && (
                  <Button type="submit" name="approve" value={item.id} variant="solid">
                    通过并发布
                  </Button>
                )}
                {item.status !== "rejected" && (
                  <Button type="submit" name="reject" value={item.id} variant="danger">
                    {item.status === "approved" ? "撤下并拒绝" : "拒绝"}
                  </Button>
                )}
                {item.status === "approved" && (
                  <Button type="submit" name="archive" value={item.id}>
                    归档
                  </Button>
                )}
                {(item.status === "rejected" || item.status === "archived") && (
                  <Button type="submit" name="restore" value={item.id}>
                    打回待审
                  </Button>
                )}
              </form>
            </section>

            <section>
              <SectionHeading title="为什么进了池子" />
              <dl className="mt-3 space-y-2 text-sm leading-6">
                {triage && (
                  <div>
                    <dt className="text-ink-3">AI 预审建议</dt>
                    <dd className="mt-1 space-y-1">
                      <p>
                        <Tag tone={VERDICT_TONES[triage.verdict]}>{TRIAGE_VERDICT_LABELS[triage.verdict]}</Tag>
                        <span className="ml-2 font-mono text-xs text-ink-3">{triage.model}</span>
                      </p>
                      <p className="text-ink-2">{triage.reason}</p>
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-ink-3">命中的关键词</dt>
                  <dd className="font-mono text-[13px]">{matched.length > 0 ? matched.join("、") : "官方来源，不要求命中"}</dd>
                </div>
                <div>
                  <dt className="text-ink-3">抓取时归到的专题</dt>
                  <dd>
                    {item.topicSlugs.length > 0
                      ? item.topicSlugs.map((slug) => topics.find((topic) => topic.slug === slug)?.name ?? slug).join("、")
                      : "没有归到专题"}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-3">地址</dt>
                  <dd className="break-all font-mono text-xs">{item.canonicalUrl}</dd>
                </div>
              </dl>
            </section>

            <section>
              <SectionHeading title="删除" />
              <p className="mt-3 text-sm leading-relaxed text-ink-3">
                删除后这一条不会再出现。来源里如果还有它，下一轮抓取会重新收进来；想长期排除，用拒绝。
              </p>
              <form action={deleteFeedItem.bind(null, item.id)} className="mt-3">
                <ConfirmButton action={deleteFeedItem.bind(null, item.id)} confirm="确定删除这一条内容吗？">
                  删除这条内容
                </ConfirmButton>
              </form>
            </section>
          </>
        }
      />

      <section className="mt-12 max-w-[44rem] border-t border-rule-strong pt-6">
        <SectionHeading title="原文摘要" note="由来源提供，未经编辑" />
        <p className="mt-4 text-[15px] leading-[1.85]">{item.excerpt}</p>
      </section>
    </>
  );
}

export default function AdminQueueItemPage({ params }: PageProps<"/admin/queue/[id]">) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <ReviewResolver params={params} />
    </Suspense>
  );
}

async function ReviewResolver({ params }: Pick<PageProps<"/admin/queue/[id]">, "params">) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) notFound();
  return <ReviewBody id={numericId} />;
}
