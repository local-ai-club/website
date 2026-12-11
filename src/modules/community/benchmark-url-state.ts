import type {
  BenchmarkFilters,
  BenchmarkTab,
  PlatformFilter,
  ReasoningFilter,
  SortDir,
  SortKey,
} from "@/modules/community/benchmark-rows";

export interface BenchmarkViewState extends BenchmarkFilters {
  tab: BenchmarkTab;
  sort: SortKey;
  dir: SortDir;
}

export const DEFAULT_VIEW_STATE: BenchmarkViewState = {
  tab: "official",
  query: "",
  hardware: "all",
  platform: "all",
  reasoning: "all",
  sort: "pass_rate",
  dir: "desc",
};

const TABS: readonly BenchmarkTab[] = ["official", "aggregates", "submissions"];
const PLATFORMS: readonly PlatformFilter[] = ["all", "huggingface", "modelscope"];
const REASONING: readonly ReasoningFilter[] = ["all", "off", "on"];
const SORT_KEYS: readonly SortKey[] = ["pass_rate", "speed", "date"];
const SORT_DIRS: readonly SortDir[] = ["desc", "asc"];

function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function parseViewState(queryString: string): BenchmarkViewState {
  const params = new URLSearchParams(queryString);
  const d = DEFAULT_VIEW_STATE;
  return {
    tab: pick(params.get("tab"), TABS, d.tab),
    query: params.get("q") ?? d.query,
    hardware: params.get("hw")?.trim() || d.hardware,
    platform: pick(params.get("platform"), PLATFORMS, d.platform),
    reasoning: pick(params.get("reasoning"), REASONING, d.reasoning),
    sort: pick(params.get("sort"), SORT_KEYS, d.sort),
    dir: pick(params.get("dir"), SORT_DIRS, d.dir),
  };
}

export function serializeViewState(state: BenchmarkViewState): string {
  const d = DEFAULT_VIEW_STATE;
  const params = new URLSearchParams();
  if (state.tab !== d.tab) params.set("tab", state.tab);
  if (state.query.trim() !== "") params.set("q", state.query);
  if (state.hardware !== d.hardware) params.set("hw", state.hardware);
  if (state.platform !== d.platform) params.set("platform", state.platform);
  if (state.reasoning !== d.reasoning) params.set("reasoning", state.reasoning);
  if (state.sort !== d.sort) params.set("sort", state.sort);
  if (state.dir !== d.dir) params.set("dir", state.dir);
  return params.toString();
}

export function hasActiveFilters(state: BenchmarkViewState): boolean {
  const d = DEFAULT_VIEW_STATE;
  return (
    state.query.trim() !== "" ||
    state.hardware !== d.hardware ||
    state.platform !== d.platform ||
    state.reasoning !== d.reasoning
  );
}
