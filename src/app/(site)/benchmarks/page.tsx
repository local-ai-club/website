import type { Metadata } from "next";

import { BenchmarksView } from "@/components/site/benchmarks-view";

export const metadata: Metadata = {
  title: "社区实测榜单",
  description: "基于 InferYard 社区成员提交的本地大模型真实硬件推理速度与题集通过率实测汇总。",
};

export default function BenchmarksPage() {
  return (
    <section className="page-container py-10 lg:py-14">
      <header className="mb-8 border-b border-rule-strong pb-5">
        <p className="font-mono text-xs tracking-[0.12em] text-seal uppercase">COMMUNITY BENCHMARKS</p>
        <h1 className="mt-2 text-2xl font-normal tracking-[-0.02em] text-ink lg:text-3xl">
          本地 AI 社区实测榜单
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-2">
          按模型制品、硬件档位、推理引擎、后端与推理模式独立分桶汇总，避免不同生成预算混算。
        </p>
      </header>
      <BenchmarksView />
    </section>
  );
}
