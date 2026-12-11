import { ArrowDown, ArrowUp, ArrowUpRight, Search } from "lucide-react";
import Link from "next/link";

import { PlatformLogo } from "@/components/site/benchmarks-model-cells";
import type {
  HardwareOption,
  PlatformFilter,
  ReasoningFilter,
  SortKey,
} from "@/modules/community/benchmark-rows";
import type { BenchmarkViewState } from "@/modules/community/benchmark-url-state";

const CHIP_ACTIVE =
  "cursor-pointer bg-seal-tint px-2.5 py-1 text-ink transition-colors duration-150";
const CHIP_IDLE =
  "cursor-pointer px-2.5 py-1 text-ink-3 transition-colors duration-150 hover:text-ink";

const PLATFORM_CHIPS: readonly (readonly [PlatformFilter, string])[] = [
  ["all", "全部"],
  ["huggingface", "HF"],
  ["modelscope", "ModelScope"],
];
const REASONING_CHIPS: readonly (readonly [ReasoningFilter, string])[] = [
  ["all", "不限"],
  ["off", "关闭"],
  ["on", "开启"],
];
const SORT_CHIPS: readonly (readonly [SortKey, string])[] = [
  ["pass_rate", "通过率"],
  ["speed", "速度"],
  ["date", "日期"],
];

interface BenchmarksToolbarProps {
  state: BenchmarkViewState;
  onChange: (patch: Partial<BenchmarkViewState>) => void;
  onSort: (key: SortKey) => void;
  hardwareOptions: HardwareOption[];
  hasFilters: boolean;
  onResetFilters: () => void;
}

function Divider() {
  return <span aria-hidden="true" className="hidden h-3.5 w-px bg-rule sm:inline-block" />;
}

export function BenchmarksToolbar({
  state,
  onChange,
  onSort,
  hardwareOptions,
  hasFilters,
  onResetFilters,
}: BenchmarksToolbarProps) {
  const hardwareTotal = hardwareOptions.reduce((sum, hw) => sum + hw.count, 0);
  const hardwareKnown = state.hardware === "all" || hardwareOptions.some((hw) => hw.key === state.hardware);
  const DirIcon = state.dir === "asc" ? ArrowUp : ArrowDown;

  return (
    <div className="space-y-3 pt-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
            strokeWidth={1.5}
          />
          <input
            type="search"
            aria-label="搜索实测记录"
            value={state.query}
            onChange={(e) => onChange({ query: e.target.value })}
            placeholder="搜索模型、作者、仓库、平台、量化、硬件或引擎..."
            className="h-9 w-full border border-ink bg-transparent pl-9 pr-3 text-sm text-ink placeholder:text-ink-3 focus:outline-2 focus:outline-offset-0 focus:outline-seal"
          />
        </div>
        {hardwareOptions.length > 0 && (
          <select
            aria-label="按硬件筛选"
            value={state.hardware}
            onChange={(e) => onChange({ hardware: e.target.value })}
            className="h-9 max-w-[260px] cursor-pointer border border-rule-strong bg-paper px-3 font-mono text-xs text-ink focus:outline-2 focus:outline-seal"
          >
            <option value="all">
              全部硬件 · {hardwareOptions.length} 种 ({hardwareTotal})
            </option>
            {!hardwareKnown && <option value={state.hardware}>{state.hardware} (0)</option>}
            {hardwareOptions.map((hw) => (
              <option key={hw.key} value={hw.key}>
                {hw.label} ({hw.count})
              </option>
            ))}
          </select>
        )}
        <Link
          href="/me"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 border border-ink bg-ink px-4 font-mono text-xs text-paper no-underline transition-colors duration-100 hover:bg-transparent hover:text-ink"
        >
          管理我的提交
          <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.5} />
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 font-mono text-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex items-center gap-1">
            <span className="mr-1 text-[11px] tracking-[0.08em] text-ink-3">平台</span>
            {PLATFORM_CHIPS.map(([val, label]) => (
              <button
                key={val}
                type="button"
                aria-pressed={state.platform === val}
                onClick={() => onChange({ platform: val })}
                className={`${state.platform === val ? CHIP_ACTIVE : CHIP_IDLE} inline-flex items-center gap-1.5`}
              >
                {val !== "all" ? <PlatformLogo platform={val} /> : null}
                <span>{label}</span>
              </button>
            ))}
          </div>

          <Divider />

          <div className="flex items-center gap-1">
            <span className="mr-1 text-[11px] tracking-[0.08em] text-ink-3">推理</span>
            {REASONING_CHIPS.map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={state.reasoning === mode}
                onClick={() => onChange({ reasoning: mode })}
                className={state.reasoning === mode ? CHIP_ACTIVE : CHIP_IDLE}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <span className="mr-1 text-[11px] tracking-[0.08em] text-ink-3">排序</span>
          {SORT_CHIPS.map(([key, label]) => {
            const active = state.sort === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                aria-label={active ? `${label}，${state.dir === "asc" ? "升序" : "降序"}，点击切换` : label}
                onClick={() => onSort(key)}
                className={`${active ? CHIP_ACTIVE : CHIP_IDLE} inline-flex items-center gap-1`}
              >
                {label}
                {active && <DirIcon aria-hidden="true" className="h-3 w-3" strokeWidth={1.5} />}
              </button>
            );
          })}
          {hasFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="ml-2 cursor-pointer text-seal underline-offset-4 hover:underline"
            >
              重置
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
