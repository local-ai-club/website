import { useRef, type KeyboardEvent } from "react";

import type { BenchmarkTab } from "@/modules/community/benchmark-rows";

export interface BenchmarkTabItem {
  id: BenchmarkTab;
  label: string;
  count: number | null;
}

export function benchmarkTabId(tab: BenchmarkTab): string {
  return `benchmarks-tab-${tab}`;
}

export function benchmarkPanelId(tab: BenchmarkTab): string {
  return `benchmarks-panel-${tab}`;
}

export function BenchmarksTabs({
  items,
  active,
  onChange,
}: {
  items: BenchmarkTabItem[];
  active: BenchmarkTab;
  onChange: (tab: BenchmarkTab) => void;
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const idx = items.findIndex((item) => item.id === active);
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = items[(idx + step + items.length) % items.length];
    onChange(next.id);
    refs.current[next.id]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="实测数据来源"
      onKeyDown={onKeyDown}
      className="flex gap-6 overflow-x-auto border-b border-rule-strong"
    >
      {items.map((item) => {
        const selected = item.id === active;
        return (
          <button
            key={item.id}
            ref={(el) => {
              refs.current[item.id] = el;
            }}
            id={benchmarkTabId(item.id)}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={benchmarkPanelId(item.id)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            className={`-mb-px inline-flex shrink-0 cursor-pointer items-baseline gap-1.5 border-b-2 py-2.5 text-sm transition-colors duration-150 ${
              selected ? "border-seal text-ink" : "border-transparent text-ink-3 hover:text-ink"
            }`}
          >
            {item.label}
            <span className="font-mono text-[11px] tabular-nums text-ink-3">
              {item.count === null ? "…" : item.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
