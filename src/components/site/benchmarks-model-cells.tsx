import { ArrowUpRight } from "lucide-react";

import {
  resolveArtifactAuthors,
  type ModelHostLink,
  type ModelHostPlatform,
} from "@/modules/community/official-catalog";

export const PLATFORM_LOGO_SRC: Record<ModelHostPlatform, string> = {
  huggingface: "/images/tools/hugging-face.svg",
  modelscope: "/images/platforms/modelscope.svg",
};

function getPlatformLabels(platform: ModelHostPlatform): { short: string; full: string } {
  switch (platform) {
    case "huggingface":
      return { short: "HF", full: "Hugging Face" };
    case "modelscope":
      return { short: "ModelScope", full: "ModelScope" };
    default: {
      const exhaustive: never = platform;
      return exhaustive;
    }
  }
}

export function PlatformLogo({
  platform,
  className = "h-3.5 w-3.5",
}: {
  platform: ModelHostPlatform;
  className?: string;
}) {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={PLATFORM_LOGO_SRC[platform]}
      alt=""
      aria-hidden="true"
      width={14}
      height={14}
      decoding="async"
      className={`${className} shrink-0 object-contain select-none`}
    />
  );
}

export function ModelAuthorCell({
  artifactId,
  title,
  quantization,
  modelPublisher,
  artifactPublisher,
  sources = [],
}: {
  artifactId: string;
  title?: string;
  quantization?: string;
  modelPublisher?: string;
  artifactPublisher?: string;
  sources?: readonly ModelHostLink[];
}) {
  const displayTitle = title && title !== artifactId ? title : artifactId;
  const hasTitle = displayTitle !== artifactId;
  const authors = resolveArtifactAuthors(modelPublisher, artifactPublisher, sources);

  return (
    <td className="min-w-[200px] py-3.5 pr-4 align-top">
      <div className="flex flex-wrap items-baseline gap-2">
        <span
          className={
            hasTitle ? "text-[15px] leading-snug text-ink" : "font-mono text-sm leading-snug text-ink"
          }
        >
          {displayTitle}
        </span>
        {quantization ? (
          <span className="bg-seal-tint/60 px-1.5 py-0.5 font-mono text-[11px] leading-none text-ink-2">
            {quantization}
          </span>
        ) : null}
      </div>
      {authors.primary ? (
        <div
          className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-ink-3"
          title={artifactId}
        >
          <span className="text-ink-2">{authors.primary}</span>
          {authors.secondary ? (
            <>
              <span aria-hidden="true">·</span>
              <span>量化 {authors.secondary}</span>
            </>
          ) : null}
        </div>
      ) : hasTitle ? (
        <div className="mt-1 font-mono text-[11px] text-ink-3">{artifactId}</div>
      ) : null}
    </td>
  );
}

export function ModelHomepageCell({ sources = [] }: { sources?: readonly ModelHostLink[] }) {
  if (sources.length === 0) {
    return <td className="min-w-[196px] py-3.5 pr-4 align-top font-mono text-xs text-ink-3">—</td>;
  }

  const uniqueRepos = Array.from(new Set(sources.map((src) => src.repo)));

  return (
    <td className="min-w-[196px] py-3.5 pr-4 align-top">
      <div className="flex flex-wrap items-center gap-1.5">
        {sources.map((src) => {
          const labels = getPlatformLabels(src.platform);
          return (
            <a
              key={`${src.platform}:${src.repo}`}
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              title={`${labels.full} 模型主页：${src.repo}`}
              className="inline-flex items-center gap-1.5 border border-rule-strong px-2 py-1 font-mono text-[11px] leading-none text-ink no-underline transition-colors duration-150 hover:border-seal hover:bg-seal-tint/60 hover:text-seal"
            >
              <PlatformLogo platform={src.platform} />
              <span>{labels.short}</span>
              <ArrowUpRight aria-hidden="true" className="h-3 w-3 shrink-0" strokeWidth={1.5} />
              <span className="sr-only">
                （{labels.full} 模型主页 {src.repo}，在新标签页打开）
              </span>
            </a>
          );
        })}
      </div>
      {uniqueRepos.length === 1 ? (
        <div
          className="mt-1.5 max-w-[228px] truncate font-mono text-[11px] text-ink-3"
          title={uniqueRepos[0]}
        >
          {uniqueRepos[0]}
        </div>
      ) : (
        <div className="mt-1.5 space-y-0.5 font-mono text-[11px] text-ink-3">
          {sources.map((src) => {
            const labels = getPlatformLabels(src.platform);
            return (
              <div
                key={`repo:${src.platform}:${src.repo}`}
                className="max-w-[228px] truncate"
                title={`${labels.full}: ${src.repo}`}
              >
                {labels.short}: {src.repo}
              </div>
            );
          })}
        </div>
      )}
    </td>
  );
}
