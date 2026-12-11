import type { Metadata } from "next";
import Link from "next/link";

import { BenchmarksView } from "@/components/site/benchmarks-view";
import { fetchOfficialCatalogData } from "@/modules/community/official-catalog";

export const metadata: Metadata = {
  title: "实测榜单",
  description:
    "汇总 InferYard 官方基线实测与社区成员提交的本地大模型真实硬件推理速度与题集通过率。",
};

export default async function BenchmarksPage() {
  const { benchmarks: officialBenchmarks, artifactMeta } = await fetchOfficialCatalogData();

  return (
    <section className="page-container py-10 lg:py-14">
      <header className="mb-8 flex flex-col gap-3 border-b border-rule-strong pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-normal leading-[1.2] tracking-[-0.02em] text-ink sm:text-[36px] text-balance">
            本地 AI 实测榜单
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-ink-2 text-pretty">
            汇总 InferYard 官方基线实测与社区成员提交的实测记录。模型文件、硬件、推理引擎与推理模式都相同的结果才会放在一起比较。
          </p>
        </div>
        <Link href="/benchmarks/pelican" className="shrink-0 font-mono text-xs text-ink-3 hover:text-seal">
          鹈鹕画廊 →
        </Link>
      </header>
      <BenchmarksView officialBenchmarks={officialBenchmarks} artifactMeta={artifactMeta} />
    </section>
  );
}
