import { ArrowDown, ArrowUp, ArrowUpRight, Search } from "lucide-react";
import Link from "next/link";

import { PlatformLogo } from "@/components/site/benchmarks-model-cells";
import {
  GROUP_BY_LABEL,
  type FacetOption,
  type GroupBy,
} from "@/modules/community/benchmark-dimensions";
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
  ["memory", "占用"],
  ["latency", "延迟"],
  ["date", "日期"],
];
const GROUP_OPTIONS: readonly GroupBy[] = ["auto", "model", "hardware", "engine", "quant", "none"];

const SELECT_CLASS =
  "h-9 max-w-[240px] cursor-pointer border border-rule-strong bg-paper px-3 font-mono text-xs text-ink focus:outline-2 focus:outline-seal";

function FacetSelect({
  label,
  allLabel,
  value,
  options,
  onChange,
}: {
  label: string;
  allLabel: string;
  value: string;
  options: FacetOption[];
  onChange: (value: string) => void;
}) {
  if (options.length === 0) return null;
  const total = options.reduce((sum, option) => sum + option.count, 0);
  const known = value === "all" || options.some((option) => option.key === value);
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={SELECT_CLASS}>
      <option value="all">
        {allLabel} · {options.length} 种 ({total})
      </option>
      {!known && <option value={value}>{value} (0)</option>}
      {options.map((option) => (
        <option key={option.key} value={option.key}>
          {option.label} ({option.count})
        </option>
      ))}
    </select>
  );
}

interface BenchmarksToolbarProps {
  state: BenchmarkViewState;
  onChange: (patch: Partial<BenchmarkViewState>) => void;
  onSort: (key: SortKey) => void;
  hardwareOptions: HardwareOption[];
  engineOptions: FacetOption[];
  quantOptions: FacetOption[];
  suiteOptions: FacetOption[];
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
  engineOptions,
  quantOptions,
  suiteOptions,
  hasFilters,
  onResetFilters,
}: BenchmarksToolbarProps) {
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
        <Link
          href="/me"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 border border-ink bg-ink px-4 font-mono text-xs text-paper no-underline transition-colors duration-100 hover:bg-transparent hover:text-ink"
        >
          管理我的提交
          <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.5} />
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <FacetSelect
          label="按硬件筛选"
          allLabel="全部硬件"
          value={state.hardware}
          options={hardwareOptions}
          onChange={(hardware) => onChange({ hardware })}
        />
        <FacetSelect
          label="按引擎筛选"
          allLabel="全部引擎"
          value={state.engine}
          options={engineOptions}
          onChange={(engine) => onChange({ engine })}
        />
        <FacetSelect
          label="按量化筛选"
          allLabel="全部量化"
          value={state.quant}
          options={quantOptions}
          onChange={(quant) => onChange({ quant })}
        />
        <FacetSelect
          label="按测评套件筛选"
          allLabel="全部套件"
          value={state.suite}
          options={suiteOptions}
          onChange={(suite) => onChange({ suite })}
        />
        <label className="ml-auto inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.08em] text-ink-3">
          分组
          <select
            aria-label="分组维度"
            value={state.group}
            onChange={(e) => onChange({ group: e.target.value as GroupBy })}
            className={SELECT_CLASS}
          >
            {GROUP_OPTIONS.map((group) => (
              <option key={group} value={group}>
                {GROUP_BY_LABEL[group]}
              </option>
            ))}
          </select>
        </label>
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
