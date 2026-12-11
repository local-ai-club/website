"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { isSupabaseBrowserConfigured } from "@/lib/supabase-browser";
import { fetchPublicUserProfile, fetchPublicUserSubmissions } from "@/modules/community/client-api";
import type { PublicBenchmarkSubmission, PublicUserProfile } from "@/modules/community/contracts";
import { formatLatency, formatResourceSummary } from "@/modules/community/metric-format";

function UserSpaceInner() {
  const searchParams = useSearchParams();
  const login = (searchParams.get("login") ?? "").trim();
  const configured = isSupabaseBrowserConfigured();
  const [loadedLogin, setLoadedLogin] = useState<string | null>(null);
  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [submissions, setSubmissions] = useState<PublicBenchmarkSubmission[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!configured || !login) {
      return;
    }
    let active = true;
    void Promise.all([fetchPublicUserProfile(login), fetchPublicUserSubmissions(login)])
      .then(([prof, subs]) => {
        if (!active) return;
        setProfile(prof);
        setSubmissions(subs);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "加载用户空间失败");
      })
      .finally(() => {
        if (active) setLoadedLogin(login);
      });
    return () => {
      active = false;
    };
  }, [configured, login]);

  const loading = configured && Boolean(login) && loadedLogin !== login;

  if (!isSupabaseBrowserConfigured()) {
    return (
      <div className="border border-rule p-6 text-sm text-ink-2">
        当前站点尚未配置 Supabase 客户端连接。
      </div>
    );
  }

  if (!login) {
    return (
      <div className="border border-rule p-6 text-sm text-ink-2">
        请指定要查看的用户名，例如 <code className="font-mono">/u?login=sunny0826</code>，或前往{" "}
        <Link href="/benchmarks" className="text-seal underline">
          实测榜单
        </Link>
        。
      </div>
    );
  }

  if (loading) {
    return (
      <div className="border border-rule p-6 font-mono text-xs text-ink-3">
        正在加载 @{login} 的公开实测记录...
      </div>
    );
  }

  if (error) {
    return <div className="border border-red bg-red-tint p-6 text-sm text-red">{error}</div>;
  }

  if (!profile) {
    return (
      <div className="border border-rule p-6 text-sm text-ink-2">
        未找到用户 <span className="font-mono text-ink">@{login}</span> 的公开空间。
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-rule-strong pb-6">
        <div className="flex items-center gap-4">
          {profile.avatar_url && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={profile.avatar_url}
              alt={profile.github_login}
              width={56}
              height={56}
              className="h-14 w-14 border border-rule object-cover"
            />
          )}
          <div>
            <h1 className="text-2xl font-normal tracking-[-0.02em] text-ink">
              {profile.display_name || profile.github_login}
            </h1>
            <p className="mt-1 font-mono text-xs text-ink-3">
              @{profile.github_login} · 加入于 {profile.created_at.slice(0, 10)}
            </p>
            {profile.bio && <p className="mt-2 max-w-2xl text-sm text-ink-2">{profile.bio}</p>}
          </div>
        </div>

        <a
          href={`https://github.com/${encodeURIComponent(profile.github_login)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center border border-rule px-3 font-mono text-xs text-ink no-underline transition-colors hover:border-ink hover:bg-ink hover:text-paper"
        >
          GitHub 主页 ↗
        </a>
      </header>

      <section>
        <div className="flex items-baseline justify-between border-b border-rule pb-3">
          <h2 className="text-lg font-semibold text-ink">公开实测记录 ({submissions.length})</h2>
          <Link href="/benchmarks" className="font-mono text-xs text-seal no-underline hover:underline">
            查看全部社区榜单 →
          </Link>
        </div>

        {submissions.length === 0 ? (
          <p className="py-8 text-sm text-ink-2">该用户暂未公开发布署名实测记录。</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-rule-strong font-mono text-xs text-ink-3">
                  <th className="py-3 pr-4 font-normal">模型制品</th>
                  <th className="py-3 pr-4 font-normal">硬件</th>
                  <th className="py-3 pr-4 font-normal">引擎 / 后端</th>
                  <th className="py-3 pr-4 font-normal">题集 / 推理</th>
                  <th className="py-3 pr-4 font-normal">速度</th>
                  <th className="py-3 pr-4 font-normal">通过率</th>
                  <th className="py-3 pr-4 font-normal">资源占用</th>
                  <th className="py-3 pr-4 font-normal">延迟 P50</th>
                  <th className="py-3 font-normal">核实日期</th>
                </tr>
              </thead>
              <tbody>
                {submissions.map((row) => (
                  <tr key={row.id} className="border-b border-rule">
                    <td className="py-3 pr-4 font-mono text-xs text-ink">{row.artifact_id}</td>
                    <td className="py-3 pr-4 text-ink-2">{row.hardware_label}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-ink-2">
                      {row.engine} / {row.backend}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-ink-3">
                      {row.suite}@{row.bundle_version} ({row.reasoning_mode})
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-ink">
                      {row.speed_tps !== null ? `${row.speed_tps.toFixed(1)} tok/s` : "—"}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-ink">
                      {row.pass_rate !== null ? `${(row.pass_rate * 100).toFixed(1)}%` : "—"}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 font-mono text-xs text-ink-2">
                      {formatResourceSummary(row)}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 font-mono text-xs text-ink-2">
                      {formatLatency(row.latency_p50_ms)}
                    </td>
                    <td className="py-3 font-mono text-xs text-ink-3">
                      核实 {(row.verified_at || row.created_at).slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export function UserSpaceView() {
  return (
    <Suspense
      fallback={
        <div className="border border-rule p-6 font-mono text-xs text-ink-3">
          正在加载用户空间...
        </div>
      }
    >
      <UserSpaceInner />
    </Suspense>
  );
}
