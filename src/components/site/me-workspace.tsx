"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { InlineConfirmButton } from "@/components/ui/inline-confirm-button";
import { isSupabaseBrowserConfigured } from "@/lib/supabase-browser";
import { checkAmIAdmin } from "@/modules/admin/client-api";
import { formatLatency, formatResourceSummary } from "@/modules/community/metric-format";
import {
  deleteMyWithdrawnSubmission,
  ensureAndFetchMyProfile,
  fetchMySubmissions,
  getBrowserSession,
  signInWithGitHub,
  signOutAccount,
  updateMyProfile,
  updateMySubmission,
  withdrawMySubmission,
} from "@/modules/community/client-api";
import {
  SUBMISSION_STATUS_LABEL,
  SUBMISSION_VISIBILITY_LABEL,
  type MyBenchmarkSubmission,
  type SubmissionVisibility,
  type UserProfileRecord,
} from "@/modules/community/contracts";

function formatDate(iso: string): string {
  return iso.slice(0, 10);
}

function formatRate(rate: number | null, passed: number | null, total: number | null): string {
  if (rate === null) return "—";
  const pct = `${(rate * 100).toFixed(1)}%`;
  if (passed !== null && total !== null) return `${pct} (${passed}/${total})`;
  return pct;
}

function SubmissionCard({
  item,
  onUpdated,
  onDeleted,
}: {
  item: MyBenchmarkSubmission;
  onUpdated: (next: MyBenchmarkSubmission) => void;
  onDeleted: () => void;
}) {
  const [visibility, setVisibility] = useState<SubmissionVisibility>(item.visibility);
  const [note, setNote] = useState(item.note);
  const [saving, setSaving] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const dirty = visibility !== item.visibility || note.trim() !== item.note;
  const canWithdraw = item.status === "pending" || item.status === "approved";

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await updateMySubmission(item.id, { visibility, note });
      onUpdated({ ...item, ...updated });
      setFeedback("已保存。");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const handleWithdraw = async () => {
    setWithdrawing(true);
    setFeedback(null);
    try {
      await withdrawMySubmission(item.id);
      onUpdated({ ...item, status: "withdrawn" });
      setConfirmWithdraw(false);
      setFeedback(item.status === "approved" ? "已撤回并从公开榜单下线。" : "已撤回。");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "撤回失败");
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <article className="border-t border-rule py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-semibold text-ink">{item.artifact_id}</span>
          <span className="border border-rule px-1.5 py-0.5 font-mono text-xs text-ink-2">
            {item.engine} / {item.backend}
          </span>
          <span className="border border-rule px-1.5 py-0.5 font-mono text-xs text-ink-3">
            {item.suite}@{item.bundle_version} · 推理:{item.reasoning_mode}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs">
          <span
            className={
              item.status === "approved"
                ? "text-seal"
                : item.status === "rejected"
                  ? "text-red"
                  : item.status === "pending"
                    ? "text-amber"
                    : "text-ink-3"
            }
          >
            {SUBMISSION_STATUS_LABEL[item.status]}
          </span>
          <span className="text-ink-3">{formatDate(item.created_at)}</span>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-3 border border-rule p-3 font-mono text-xs sm:grid-cols-4">
        <div>
          <dt className="text-ink-3">硬件</dt>
          <dd className="mt-1 text-ink">{item.hardware_label}</dd>
        </div>
        <div>
          <dt className="text-ink-3">速度 ({item.speed_metric})</dt>
          <dd className="mt-1 text-ink">
            {item.speed_tps !== null ? `${item.speed_tps.toFixed(1)} tok/s` : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-ink-3">通过率</dt>
          <dd className="mt-1 text-ink">{formatRate(item.pass_rate, item.passed, item.total)}</dd>
        </div>
        <div>
          <dt className="text-ink-3">展示方式</dt>
          <dd className="mt-1 text-ink">{SUBMISSION_VISIBILITY_LABEL[item.visibility]}</dd>
        </div>
        <div>
          <dt className="text-ink-3">资源占用</dt>
          <dd className="mt-1 text-ink">{formatResourceSummary(item)}</dd>
        </div>
        <div>
          <dt className="text-ink-3">延迟 P50 / P95</dt>
          <dd className="mt-1 text-ink">
            {item.latency_p50_ms != null
              ? `${formatLatency(item.latency_p50_ms)} / ${formatLatency(item.latency_p95_ms)}`
              : "—"}
          </dd>
        </div>
      </dl>

      {item.status === "rejected" && item.reject_reason && (
        <p className="mt-2 border border-red bg-red-tint px-3 py-2 text-xs text-red">
          未通过说明：{item.reject_reason}
        </p>
      )}

      {item.status === "withdrawn" ? (
        <div className="mt-4 w-fit">
          <InlineConfirmButton
            label="删除"
            warning="删除后，这条提交和备注无法恢复。你可以重新上传同一份测评。"
            onConfirm={async () => {
              await deleteMyWithdrawnSubmission(item.id);
              onDeleted();
            }}
          />
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex flex-col gap-1">
            <span className="font-mono text-xs text-ink-3">署名偏好</span>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as SubmissionVisibility)}
              className="h-10 border border-rule bg-transparent px-3 text-sm text-ink"
            >
              <option value="public">公开署名</option>
              <option value="anonymous">匿名上榜</option>
            </select>
          </label>

          <label className="flex flex-1 flex-col gap-1">
            <span className="font-mono text-xs text-ink-3">环境备注（仅自己与后台可见，≤280 字）</span>
            <input
              type="text"
              maxLength={280}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="例如：室温 24°C、插电性能模式、驱动版本..."
              className="h-10 w-full border border-rule bg-transparent px-3 text-sm text-ink placeholder:text-ink-3"
            />
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={() => void handleSave()}
              className="h-10 cursor-pointer border border-ink bg-ink px-4 text-sm text-paper transition-colors hover:bg-transparent hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              {saving ? "保存中..." : "保存更改"}
            </button>
            {canWithdraw && !confirmWithdraw && (
              <button
                type="button"
                onClick={() => setConfirmWithdraw(true)}
                className="h-10 cursor-pointer border border-red bg-transparent px-3 text-sm text-red transition-colors hover:bg-red hover:text-paper"
              >
                撤回
              </button>
            )}
            {canWithdraw && confirmWithdraw && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={withdrawing}
                  onClick={() => void handleWithdraw()}
                  className="h-10 cursor-pointer border border-red bg-red px-3 text-sm text-paper"
                >
                  {withdrawing ? "撤回中..." : "确认撤回"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmWithdraw(false)}
                  className="h-10 cursor-pointer border border-rule px-3 text-sm text-ink-2"
                >
                  取消
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {feedback && <p className="mt-2 font-mono text-xs text-seal">{feedback}</p>}
    </article>
  );
}

export function MeWorkspace() {
  const configured = isSupabaseBrowserConfigured();
  const [loading, setLoading] = useState(configured);
  const [signedIn, setSignedIn] = useState(false);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [submissions, setSubmissions] = useState<MyBenchmarkSubmission[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const session = await getBrowserSession();
      if (!session) {
        setSignedIn(false);
        setProfile(null);
        setIsAdmin(false);
        setSubmissions([]);
        return;
      }
      setSignedIn(true);
      const [prof, subs, adminFlag] = await Promise.all([
        ensureAndFetchMyProfile(),
        fetchMySubmissions(),
        checkAmIAdmin(),
      ]);
      setProfile(prof);
      setIsAdmin(adminFlag);
      setDisplayName(prof?.display_name ?? "");
      setBio(prof?.bio ?? "");
      setSubmissions(subs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载个人数据失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    void getBrowserSession()
      .then(async (session) => {
        if (cancelled) return;
        if (!session) {
          setSignedIn(false);
          setProfile(null);
          setIsAdmin(false);
          setSubmissions([]);
          return;
        }
        setSignedIn(true);
        const [prof, subs, adminFlag] = await Promise.all([
          ensureAndFetchMyProfile(),
          fetchMySubmissions(),
          checkAmIAdmin(),
        ]);
        if (cancelled) return;
        setProfile(prof);
        setIsAdmin(adminFlag);
        setDisplayName(prof?.display_name ?? "");
        setBio(prof?.bio ?? "");
        setSubmissions(subs);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "加载个人数据失败");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [configured]);

  if (!isSupabaseBrowserConfigured()) {
    return (
      <div className="border border-rule p-6">
        <p className="font-mono text-xs tracking-[0.08em] text-ink-3 uppercase">NOT CONFIGURED</p>
        <p className="mt-2 text-sm text-ink-2">当前站点尚未配置 Supabase 客户端环境变量。</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="border border-rule p-6">
        <p className="font-mono text-xs tracking-[0.08em] text-ink-3 uppercase">LOADING</p>
        <p className="mt-2 text-sm text-ink-2">正在加载你的账号与提交记录...</p>
      </div>
    );
  }

  if (!signedIn) {
    return (
      <div className="border border-rule p-8">
        <p className="font-mono text-xs tracking-[0.08em] text-seal uppercase">GITHUB OAUTH</p>
        <h2 className="mt-2 text-xl font-semibold text-ink">登录管理你的测评提交</h2>
        <p className="mt-2 max-w-xl text-sm text-ink-2">
          使用与 InferYard Studio / CLI 相同的 GitHub 账号登录，即可查看审核状态、调整署名、补充环境备注、撤回提交或删除已撤回的记录。
        </p>
        <button
          type="button"
          onClick={() => void signInWithGitHub("/me")}
          className="mt-6 inline-flex h-10 cursor-pointer items-center border border-ink bg-ink px-5 text-sm text-paper transition-colors hover:bg-transparent hover:text-ink"
        >
          使用 GitHub 登录
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const updated = await updateMyProfile({ display_name: displayName, bio });
      setProfile(updated);
      setProfileMsg("个人资料已更新。");
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : "资料更新失败");
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="space-y-10">
      {error && (
        <div className="border border-red bg-red-tint p-4 text-sm text-red">{error}</div>
      )}

      {profile && (
        <section className="border border-rule p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-4">
            <div className="flex items-center gap-3">
              {profile.avatar_url && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={profile.avatar_url}
                  alt={profile.github_login}
                  width={44}
                  height={44}
                  className="h-11 w-11 border border-rule object-cover"
                />
              )}
              <div>
                <p className="text-base font-semibold text-ink">
                  {profile.display_name || profile.github_login}
                </p>
                <p className="font-mono text-xs text-ink-3">@{profile.github_login}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {isAdmin && (
                <Link
                  href="/admin"
                  className="inline-flex h-9 items-center border border-seal bg-seal-tint px-3 font-mono text-xs text-seal no-underline transition-colors hover:bg-seal hover:text-paper"
                >
                  管理后台
                </Link>
              )}
              <Link
                href={`/u?login=${encodeURIComponent(profile.github_login)}` as "/u"}
                className="inline-flex h-9 items-center border border-rule px-3 font-mono text-xs text-ink no-underline transition-colors hover:border-ink hover:bg-seal-tint hover:text-seal"
              >
                查看公开主页
              </Link>
              <button
                type="button"
                onClick={() => void signOutAccount().then(() => loadAll())}
                className="inline-flex h-9 cursor-pointer items-center border border-rule bg-transparent px-3 font-mono text-xs text-ink-2 transition-colors hover:border-ink hover:text-ink"
              >
                退出登录
              </button>
            </div>
          </div>

          <form onSubmit={(e) => void handleSaveProfile(e)} className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="font-mono text-xs text-ink-3">显示名称</span>
              <input
                type="text"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="h-10 border border-rule bg-transparent px-3 text-sm text-ink"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-xs text-ink-3">一句话简介（公开展示，≤280 字）</span>
              <input
                type="text"
                maxLength={280}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="例如：常驻测试设备 Mac Studio M4 Max / RTX 4090"
                className="h-10 border border-rule bg-transparent px-3 text-sm text-ink placeholder:text-ink-3"
              />
            </label>
            <div className="flex items-center gap-3 sm:col-span-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="h-10 cursor-pointer border border-ink bg-ink px-4 text-sm text-paper transition-colors hover:bg-transparent hover:text-ink disabled:opacity-50"
              >
                {savingProfile ? "保存中..." : "保存资料"}
              </button>
              {profileMsg && <span className="font-mono text-xs text-seal">{profileMsg}</span>}
            </div>
          </form>
        </section>
      )}

      <section>
        <div className="flex items-baseline justify-between border-b border-rule-strong pb-3">
          <h2 aria-live="polite" className="text-lg font-semibold text-ink">
            我的测评提交 ({submissions.length})
          </h2>
          <Link
            href="/benchmarks"
            className="font-mono text-xs text-seal no-underline hover:underline"
          >
            浏览公开实测榜单 →
          </Link>
        </div>

        {submissions.length === 0 ? (
          <div className="border-b border-rule py-10 text-sm text-ink-2">
            暂无测评记录。在 InferYard Studio 跑完测评后点击「分享到社区」，或通过 CLI 执行上传即可在此管理。
          </div>
        ) : (
          <div>
            {submissions.map((item) => (
              <SubmissionCard
                key={item.id}
                item={item}
                onUpdated={(next) =>
                  setSubmissions((prev) => prev.map((row) => (row.id === next.id ? next : row)))
                }
                onDeleted={() => setSubmissions((prev) => prev.filter((row) => row.id !== item.id))}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
