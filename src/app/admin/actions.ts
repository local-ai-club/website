"use server";

import { eq, inArray, max } from "drizzle-orm";
import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { feedItems, getDatabase, isUniqueViolation, sources, tools, topics } from "@/db";
import { verifyAdminCredentials } from "@/modules/admin-auth/admins";
import { isLocked, recordFailure, resetFailures } from "@/modules/admin-auth/rate-limit";
import { createAdminSession, destroyAdminSession, requireAdmin } from "@/modules/admin-auth/session";
import { triggerStaticDeploy } from "@/modules/admin/deploy";
import {
  failureState,
  feedItemEditFromForm,
  feedItemEditSchema,
  fieldErrorsOf,
  loginSchema,
  sourceInputFromForm,
  sourceInputSchema,
  savedState,
  successState,
  toolInputFromForm,
  toolInputSchema,
  topicInputFromForm,
  topicInputSchema,
  type ActionState,
} from "@/modules/admin/schemas";
import { FEED_ITEM_STATUSES, type FeedItemStatus } from "@/modules/content/contracts";
import { feedItemSearchValues, toolContentValues, topicContentValues } from "@/modules/content/content-values";
import { CONTENT_TAG, FEED_TAG } from "@/modules/content/queries";
import { canonicalizeUrl } from "@/modules/ingest/normalize";
import { runIngest } from "@/modules/ingest/run";
import { asRoute } from "@/lib/routes";
import { withIngestLock } from "@/modules/ingest/lock";

// Server Action 为公开 POST 端点，每个写操作入口都必须先调用 requireAdmin()。
const MAX_BULK_IDS = 200;

const isSafeNextPath = (value: FormDataEntryValue | null): value is string =>
  typeof value === "string" && value.startsWith("/admin") && !value.startsWith("//");

async function clientIp(): Promise<string> {
  const store = await headers();
  const forwarded = store.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || store.get("x-real-ip") || "local";
}

export async function loginAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return failureState("请检查输入", fieldErrorsOf(parsed.error));

  const key = `${parsed.data.email.trim().toLowerCase()}|${await clientIp()}`;
  if (isLocked(key)) return failureState("尝试次数过多，请 15 分钟后再试。");

  const adminId = await verifyAdminCredentials(getDatabase(), parsed.data);
  if (adminId === null) {
    recordFailure(key);
    return failureState("邮箱或密码不对。");
  }
  resetFailures(key);
  await createAdminSession(adminId);

  const next = formData.get("next");
  redirect(isSafeNextPath(next) ? asRoute(next) : "/admin");
}

export async function logoutAction(): Promise<void> {
  await destroyAdminSession();
  redirect("/admin/login");
}

async function applyFeedItemStatus(ids: number[], status: FeedItemStatus): Promise<void> {
  const now = new Date();
  await getDatabase()
    .update(feedItems)
    .set({
      status,
      decidedAt: status === "pending" ? null : now,
      approvedAt: status === "approved" ? now : null,
      updatedAt: now,
    })
    .where(inArray(feedItems.id, ids));
  updateTag(FEED_TAG);
}

const isFeedItemStatus = (value: string): value is FeedItemStatus =>
  (FEED_ITEM_STATUSES as readonly string[]).includes(value);

function selectedIdsFromForm(formData: FormData): number[] {
  return formData
    .getAll("ids")
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0)
    .slice(0, MAX_BULK_IDS);
}

async function applySingleQueueAction(formData: FormData): Promise<boolean> {
  const single: Array<[name: string, status: FeedItemStatus]> = [
    ["approve", "approved"],
    ["reject", "rejected"],
    ["restore", "pending"],
    ["archive", "archived"],
  ];
  for (const [name, status] of single) {
    const raw = formData.get(name);
    if (typeof raw === "string") {
      const id = Number(raw);
      if (Number.isInteger(id) && id > 0) await applyFeedItemStatus([id], status);
      return true;
    }
  }
  return false;
}

export async function queueAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const bulk = formData.get("bulk");
  if (typeof bulk === "string" && isFeedItemStatus(bulk)) {
    const ids = selectedIdsFromForm(formData);
    if (ids.length > 0) await applyFeedItemStatus(ids, bulk);
    return;
  }

  await applySingleQueueAction(formData);
}

export async function queueFormAction(
  _previous: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const bulk = formData.get("bulk");
  if (bulk === "approved_and_deploy") {
    const ids = selectedIdsFromForm(formData);
    if (ids.length === 0) return failureState("请先勾选要通过并发布的条目。");
    await applyFeedItemStatus(ids, "approved");
    const deploy = await triggerStaticDeploy();
    if (!deploy.ok) {
      return failureState(`已通过 ${ids.length} 条，但触发线上发布失败：${deploy.message}`);
    }
    return { ok: true, error: null, message: `已通过 ${ids.length} 条。${deploy.message}` };
  }

  if (typeof bulk === "string" && isFeedItemStatus(bulk)) {
    const ids = selectedIdsFromForm(formData);
    if (ids.length === 0) return failureState("请先勾选要操作的条目。");
    await applyFeedItemStatus(ids, bulk);
    const verb = bulk === "approved" ? "通过" : bulk === "rejected" ? "拒绝" : "更新";
    return { ok: true, error: null, message: `已${verb} ${ids.length} 条。` };
  }

  await applySingleQueueAction(formData);
  return successState;
}

export async function updateFeedItem(id: number, _previous: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = feedItemEditSchema.safeParse(feedItemEditFromForm(formData));
  if (!parsed.success) return failureState("请检查标出的字段", fieldErrorsOf(parsed.error));
  const input = parsed.data;

  const db = getDatabase();
  const existing = await db
    .select({ title: feedItems.title, excerpt: feedItems.excerpt })
    .from(feedItems)
    .where(eq(feedItems.id, id))
    .limit(1);
  const current = existing[0];
  if (!current) return failureState("这条内容不存在。");

  try {
    await db
      .update(feedItems)
      .set({
        titleZh: input.titleZh ?? null,
        summaryZh: input.summaryZh ?? null,
        url: input.url,
        canonicalUrl: canonicalizeUrl(input.url),
        topicSlugs: input.topicSlugs,
        itemType: input.itemType,
        isFeatured: input.isFeatured,
        ...feedItemSearchValues({
          title: current.title,
          titleZh: input.titleZh ?? null,
          excerpt: current.excerpt,
          summaryZh: input.summaryZh ?? null,
        }),
        updatedAt: new Date(),
      })
      .where(eq(feedItems.id, id));
  } catch (error) {
    if (isUniqueViolation(error)) {
      return failureState("已经有另一条内容指向这个地址。", { url: ["换一个地址，或者删掉那条重复的内容"] });
    }
    throw error;
  }

  updateTag(FEED_TAG);
  return savedState;
}

export async function deleteFeedItem(id: number): Promise<void> {
  await requireAdmin();
  await getDatabase().delete(feedItems).where(eq(feedItems.id, id));
  updateTag(FEED_TAG);
}

export async function createTool(_previous: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = toolInputSchema.safeParse(toolInputFromForm(formData));
  if (!parsed.success) return failureState("请检查标出的字段", fieldErrorsOf(parsed.error));

  const db = getDatabase();
  const taken = await db.select({ id: tools.id }).from(tools).where(eq(tools.slug, parsed.data.slug)).limit(1);
  if (taken.length > 0) return failureState("保存失败", { slug: ["这个 slug 已经被另一个条目占用了"] });

  let createdId: number | undefined;
  try {
    const [created] = await db
      .insert(tools)
      .values(toolContentValues({ ...parsed.data, verifiedAt: new Date() }))
      .returning({ id: tools.id });
    createdId = created?.id;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return failureState("保存失败", { slug: ["这个 slug 已经被另一个条目占用了"] });
    }
    throw error;
  }

  updateTag(CONTENT_TAG);
  redirect(asRoute(`/admin/tools/${createdId ?? ""}`));
}

export async function updateTool(id: number, _previous: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = toolInputSchema.safeParse(toolInputFromForm(formData));
  if (!parsed.success) return failureState("请检查标出的字段", fieldErrorsOf(parsed.error));

  const db = getDatabase();
  const clash = await db
    .select({ id: tools.id })
    .from(tools)
    .where(eq(tools.slug, parsed.data.slug))
    .limit(1);
  if (clash.some((row) => row.id !== id)) {
    return failureState("保存失败", { slug: ["这个 slug 已经被另一个条目占用了"] });
  }

  try {
    await db
      .update(tools)
      .set(toolContentValues({ ...parsed.data, verifiedAt: new Date() }))
      .where(eq(tools.id, id));
  } catch (error) {
    if (isUniqueViolation(error)) {
      return failureState("保存失败", { slug: ["这个 slug 已经被另一个条目占用了"] });
    }
    throw error;
  }

  updateTag(CONTENT_TAG);
  return savedState;
}

export async function setToolPublished(id: number, published: boolean): Promise<void> {
  await requireAdmin();
  await getDatabase().update(tools).set({ published, updatedAt: new Date() }).where(eq(tools.id, id));
  updateTag(CONTENT_TAG);
}

export async function deleteTool(id: number): Promise<void> {
  await requireAdmin();
  await getDatabase().delete(tools).where(eq(tools.id, id));
  updateTag(CONTENT_TAG);
  redirect("/admin/tools");
}

export async function createTopic(_previous: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = topicInputSchema.safeParse(topicInputFromForm(formData));
  if (!parsed.success) return failureState("请检查标出的字段", fieldErrorsOf(parsed.error));

  const db = getDatabase();
  const taken = await db.select({ id: topics.id }).from(topics).where(eq(topics.slug, parsed.data.slug)).limit(1);
  if (taken.length > 0) return failureState("保存失败", { slug: ["这个 slug 已经被另一篇专题占用了"] });

  const [last] = await db.select({ order: max(topics.sortOrder) }).from(topics);
  let createdId: number | undefined;
  try {
    const [created] = await db
      .insert(topics)
      .values(topicContentValues({ ...parsed.data, sortOrder: (last?.order ?? 0) + 1 }))
      .returning({ id: topics.id });
    createdId = created?.id;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return failureState("保存失败", { slug: ["这个 slug 已经被另一篇专题占用了"] });
    }
    throw error;
  }

  updateTag(CONTENT_TAG);
  redirect(asRoute(`/admin/topics/${createdId ?? ""}`));
}

export async function updateTopic(id: number, _previous: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = topicInputSchema.safeParse(topicInputFromForm(formData));
  if (!parsed.success) return failureState("请检查标出的字段", fieldErrorsOf(parsed.error));

  const db = getDatabase();
  const clash = await db.select({ id: topics.id }).from(topics).where(eq(topics.slug, parsed.data.slug)).limit(1);
  if (clash.some((row) => row.id !== id)) {
    return failureState("保存失败", { slug: ["这个 slug 已经被另一篇专题占用了"] });
  }

  try {
    await db.update(topics).set(topicContentValues(parsed.data)).where(eq(topics.id, id));
  } catch (error) {
    if (isUniqueViolation(error)) {
      return failureState("保存失败", { slug: ["这个 slug 已经被另一篇专题占用了"] });
    }
    throw error;
  }

  updateTag(CONTENT_TAG);
  return savedState;
}

export async function setTopicPublished(id: number, published: boolean): Promise<void> {
  await requireAdmin();
  await getDatabase().update(topics).set({ published, updatedAt: new Date() }).where(eq(topics.id, id));
  updateTag(CONTENT_TAG);
}

export async function deleteTopic(id: number): Promise<void> {
  await requireAdmin();
  await getDatabase().delete(topics).where(eq(topics.id, id));
  updateTag(CONTENT_TAG);
  redirect("/admin/topics");
}

export async function createSource(_previous: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = sourceInputSchema.safeParse(sourceInputFromForm(formData));
  if (!parsed.success) return failureState("请检查标出的字段", fieldErrorsOf(parsed.error));
  const input = parsed.data;

  await getDatabase().insert(sources).values({
    name: input.name,
    type: input.type,
    url: input.url ?? null,
    query: input.query ?? null,
    homeUrl: input.homeUrl ?? null,
    trust: input.trust,
    autoApprove: input.autoApprove,
    enabled: input.enabled,
    topicHints: input.topicHints,
    minScore: input.minScore ?? null,
    note: input.note ?? null,
  });

  redirect("/admin/sources");
}

export async function updateSource(id: number, _previous: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = sourceInputSchema.safeParse(sourceInputFromForm(formData));
  if (!parsed.success) return failureState("请检查标出的字段", fieldErrorsOf(parsed.error));
  const input = parsed.data;

  await getDatabase()
    .update(sources)
    .set({
      name: input.name,
      type: input.type,
      url: input.url ?? null,
      query: input.query ?? null,
      homeUrl: input.homeUrl ?? null,
      trust: input.trust,
      autoApprove: input.autoApprove,
      enabled: input.enabled,
      topicHints: input.topicHints,
      minScore: input.minScore ?? null,
      note: input.note ?? null,
      updatedAt: new Date(),
    })
    .where(eq(sources.id, id));

  return successState;
}

export async function setSourceEnabled(id: number, enabled: boolean): Promise<void> {
  await requireAdmin();
  await getDatabase().update(sources).set({ enabled, updatedAt: new Date() }).where(eq(sources.id, id));
}

export async function setSourceAutoApprove(id: number, autoApprove: boolean): Promise<void> {
  await requireAdmin();
  await getDatabase().update(sources).set({ autoApprove, updatedAt: new Date() }).where(eq(sources.id, id));
}

export async function deleteSource(id: number): Promise<void> {
  await requireAdmin();
  await getDatabase().delete(sources).where(eq(sources.id, id));
  updateTag(FEED_TAG);
  redirect("/admin/sources");
}

export async function runIngestAction(): Promise<ActionState> {
  await requireAdmin();
  const locked = await withIngestLock(() =>
    runIngest(getDatabase(), {
      trigger: "manual",
      githubToken: process.env.GITHUB_TOKEN ?? null,
    }),
  );
  if (!locked.acquired) return failureState("已有一轮抓取正在运行，请等它结束后再刷新。");

  const summary = locked.value;
  if (summary.inserted > 0 || summary.starsRefreshed > 0) {
    updateTag(FEED_TAG);
    updateTag(CONTENT_TAG);
  }
  const trouble = summary.errors.length > 0 ? ` 有 ${summary.errors.length} 个来源出错，详见"抓取记录"。` : "";
  return {
    ok: true,
    error: null,
    message: `取回 ${summary.fetched} 条，新写入 ${summary.inserted} 条：待审 ${summary.pending}，自动通过 ${summary.autoApproved}，判为不相关 ${summary.rejected}。${trouble}`,
  };
}

export async function triggerStaticDeployAction(): Promise<ActionState> {
  await requireAdmin();
  const result = await triggerStaticDeploy();
  if (!result.ok) return failureState(result.message);
  return { ok: true, error: null, message: result.message };
}
