import type { Metadata } from "next";
import Link from "next/link";

import { PelicanGallery } from "@/components/site/pelican-gallery";
import { fetchOfficialCatalogData } from "@/modules/community/official-catalog";

export const metadata: Metadata = {
  title: "鹈鹕画廊",
  description: "社区成员用本地大模型跑 zh-svg-pelican 题包生成的 SVG 作品：一只骑自行车的鹈鹕。",
};

export default async function PelicanGalleryPage() {
  const { artifactMeta } = await fetchOfficialCatalogData();

  return (
    <section className="page-container py-10 lg:py-14">
      <header className="mb-8 flex flex-col gap-3 border-b border-rule-strong pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-normal leading-[1.2] tracking-[-0.02em] text-ink sm:text-[36px] text-balance">
            鹈鹕画廊
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-ink-2 text-pretty">
            同一道题交给不同的本地模型：
            <span className="font-mono text-[13px] text-ink">
              Generate an animated SVG of a pelican riding a bicycle
            </span>
            。这道题只展示作品，不打分。点击作品可以放大查看动画。
          </p>
        </div>
        <Link href="/benchmarks" className="shrink-0 font-mono text-xs text-ink-3 hover:text-seal">
          ← 返回实测榜单
        </Link>
      </header>
      <PelicanGallery artifactMeta={artifactMeta} />
    </section>
  );
}
