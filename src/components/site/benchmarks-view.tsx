"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { isSupabaseBrowserConfigured } from "@/lib/supabase-browser";
import { fetchPublicBenchmarks } from "@/modules/community/client-api";
import type {
  PublicBenchmarkSubmission,
  PublicCommunityAggregate,
} from "@/modules/community/contracts";

export function BenchmarksView() {
  const configured = isSupabaseBrowserConfigured();
  const [loading, setLoading] = useState(configured);
  const [aggregates, setAggregates] = useState<PublicCommunityAggregate[]>([]);
  const [submissions, setSubmissions] = useState<PublicBenchmarkSubmission[]>([]);
  const [query, setQuery] = useState("");
  const [reasoningFilter, setReasoningFilter] = useState<"all" | "off" | "on">("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) {
      return;
    }
    let active = true;
    void fetchPublicBenchmarks()
      .then((res) => {
        if (!active) return;
        setAggregates(res.aggregates);
        setSubmissions(res.submissions);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "加载社区实测数据失败");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [configured]);

  const filteredAggs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return aggregates.filter((row) => {
      if (reasoningFilter !== "all" && row.reasoning_mode !== reasoningFilter) return false;
      if (!q) return true;
      return (
        row.artifact_id.toLowerCase().includes(q) ||
        row.hardware_class.toLowerCase().includes(q) ||
        row.engine.toLowerCase().includes(q) ||
        row.suite.toLowerCase().includes(q)
      );
    });
  }, [aggregates, query, reasoningFilter]);

  const filteredSubs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return submissions.filter((row) => {
      if (reasoningFilter !== "all" && row.reasoning_mode !== reasoningFilter) return false;
      if (!q) return true;
      return (
        row.artifact_id.toLowerCase().includes(q) ||
        row.hardware_label.toLowerCase().includes(q) ||
        row.engine.toLowerCase().includes(q) ||
        (row.submitter_login ?? "").toLowerCase().includes(q)
      );
    });
  }, [submissions, query, reasoningFilter]);

  if (!isSupabaseBrowserConfigured()) {
    return (
      <div className="border border-rule p-6 text-sm text-ink-2">
        当前环境未配置 Supabase 客户端变量，社区实测数据将在配置完成后自动加载。
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center gap-3 border-b border-rule pb-4">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="筛选模型 ID、硬件型号、引擎或贡献者..."
          className="h-9 min-w-[240px] flex-1 border border-rule bg-transparent px-3 text-sm text-ink placeholder:text-ink-3"
        />
        <div className="flex items-center gap-1 font-mono text-xs">
          {(["all", "off", "on"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setReasoningFilter(mode)}
              className={
                reasoningFilter === mode
                  ? "h-9 cursor-pointer border border-seal bg-seal-tint px-3 text-ink"
                  : "h-9 cursor-pointer border border-rule bg-transparent px-3 text-ink-3 hover:text-ink"
              }
            >
              {mode === "all" ? "全部模式" : `推理:${mode}`}
            </button>
          ))}
        </div>
        <Link
          href="/me"
          className="inline-flex h-9 items-center border border-ink bg-ink px-4 font-mono text-xs text-paper no-underline transition-colors hover:bg-transparent hover:text-ink"
        >
          管理我的提交
        </Link>
      </div>

      {error && <div className="border border-red bg-red-tint p-4 text-sm text-red">{error}</div>}

      {loading ? (
        <div className="border border-rule p-6 font-mono text-xs text-ink-3">
          正在加载社区实测榜单...
        </div>
      ) : (
        <>
          <section>
            <h2 className="border-b border-rule-strong pb-3 text-lg font-semibold text-ink">
              同硬件聚合中位数 ({filteredAggs.length})
            </h2>
            {filteredAggs.length === 0 ? (
              <p className="py-8 text-sm text-ink-2">暂无符合条件的聚合实测数据。</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-rule font-mono text-xs text-ink-3">
                      <th className="py-3 pr-4 font-normal">模型制品</th>
                      <th className="py-3 pr-4 font-normal">硬件档位</th>
                      <th className="py-3 pr-4 font-normal">引擎 / 后端</th>
                      <th className="py-3 pr-4 font-normal">题集 / 推理</th>
                      <th className="py-3 pr-4 font-normal">中位速度</th>
                      <th className="py-3 pr-4 font-normal">中位通过率</th>
                      <th className="py-3 font-normal">样本 / 贡献者</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAggs.map((row) => {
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
                        <tr key={key} className="border-b border-rule">
                          <td className="py-3 pr-4 font-mono text-xs text-ink">{row.artifact_id}</td>
                          <td className="py-3 pr-4 font-mono text-xs text-ink-2">{row.hardware_class}</td>
                          <td className="py-3 pr-4 font-mono text-xs text-ink-2">
                            {row.engine} / {row.backend}
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs text-ink-3">
                            {row.suite}@{row.bundle_version} ({row.reasoning_mode})
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs text-ink">
                            {row.median_tps !== null ? `${row.median_tps.toFixed(1)} tok/s` : "—"}{" "}
                            <span className="text-ink-3">({row.speed_metric})</span>
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs text-ink">
                            {row.median_pass_rate !== null
                              ? `${(row.median_pass_rate * 100).toFixed(1)}%`
                              : "—"}
                          </td>
                          <td className="py-3 font-mono text-xs text-seal">
                            n={row.sample_count} / {row.contributor_count} 人
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section>
            <h2 className="border-b border-rule-strong pb-3 text-lg font-semibold text-ink">
              最新收录实测 ({filteredSubs.length})
            </h2>
            {filteredSubs.length === 0 ? (
              <p className="py-8 text-sm text-ink-2">暂无已收录的社区实测记录。</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-rule font-mono text-xs text-ink-3">
                      <th className="py-3 pr-4 font-normal">模型制品</th>
                      <th className="py-3 pr-4 font-normal">硬件</th>
                      <th className="py-3 pr-4 font-normal">引擎</th>
                      <th className="py-3 pr-4 font-normal">速度</th>
                      <th className="py-3 pr-4 font-normal">通过率</th>
                      <th className="py-3 pr-4 font-normal">贡献者</th>
                      <th className="py-3 font-normal">核实日期</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSubs.map((row) => (
                      <tr key={row.id} className="border-b border-rule">
                        <td className="py-3 pr-4 font-mono text-xs text-ink">{row.artifact_id}</td>
                        <td className="py-3 pr-4 text-ink-2">{row.hardware_label}</td>
                        <td className="py-3 pr-4 font-mono text-xs text-ink-2">
                          {row.engine}/{row.backend}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-ink">
                          {row.speed_tps !== null ? `${row.speed_tps.toFixed(1)} tok/s` : "—"}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-ink">
                          {row.pass_rate !== null ? `${(row.pass_rate * 100).toFixed(1)}%` : "—"}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs">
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
        </>
      )}
    </div>
  );
}
