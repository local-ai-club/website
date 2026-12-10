export const DEFAULT_CATALOG_BUNDLE_URL =
  "https://updates.guoxudong.io/catalog/v1/catalog.bundle.json";
export const DEFAULT_CATALOG_META_URL =
  "https://updates.guoxudong.io/catalog/v1/catalog-meta.json";

const SHA256_HEX = /^[0-9a-f]{64}$/i;

export interface OfficialCatalogData {
  benchmarks: OfficialBenchmarkEntry[];
  artifactMeta: Record<string, CatalogArtifactMeta>;
}

export interface CatalogArtifactMeta {
  title: string;
  quantization: string;
}

export interface OfficialBenchmarkEntry {
  id: string;
  artifact_id: string;
  model_title: string;
  quantization: string;
  hardware_label: string;
  engine: string;
  backend: string;
  suite: string;
  bundle_version: string;
  scorer_version: string;
  reasoning_mode: "off" | "on";
  speed_metric: "decode_tps" | "output_tps";
  speed_tps: number | null;
  passed: number | null;
  total: number | null;
  pass_rate: number | null;
  peak_mem_bytes: number | null;
  measured_at: string;
}

interface RawArtifact {
  id?: unknown;
  quantization?: unknown;
}

interface RawModel {
  title?: unknown;
  artifacts?: unknown;
}

interface RawEvidenceEntry {
  engine?: unknown;
  backends?: unknown;
  suite?: unknown;
  bundle_version?: unknown;
  scorer_version?: unknown;
  reasoning_mode?: unknown;
  speed_metric?: unknown;
  speed_tps?: unknown;
  passed?: unknown;
  total?: unknown;
  pass_rate?: unknown;
  peak_mem_bytes?: unknown;
  hardware_label?: unknown;
  measured_at?: unknown;
}

function asNumberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asNonEmptyString(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function indexArtifacts(catalogObj: unknown): Map<string, CatalogArtifactMeta> {
  const meta = new Map<string, CatalogArtifactMeta>();
  if (!catalogObj || typeof catalogObj !== "object") return meta;
  const models = (catalogObj as { models?: unknown }).models;
  if (!Array.isArray(models)) return meta;
  for (const rawModel of models) {
    if (!rawModel || typeof rawModel !== "object") continue;
    const model = rawModel as RawModel;
    const title = asNonEmptyString(model.title);
    if (!Array.isArray(model.artifacts)) continue;
    for (const rawArt of model.artifacts) {
      if (!rawArt || typeof rawArt !== "object") continue;
      const art = rawArt as RawArtifact;
      const id = asNonEmptyString(art.id);
      if (!id) continue;
      meta.set(id, {
        title: title || id,
        quantization: asNonEmptyString(art.quantization),
      });
    }
  }
  return meta;
}

export function parseOfficialCatalogMeta(raw: unknown): Record<string, CatalogArtifactMeta> {
  if (!raw || typeof raw !== "object") return {};
  const doc = raw as { catalog?: unknown };
  return Object.fromEntries(indexArtifacts(doc.catalog));
}

export function parseOfficialCatalogBundle(raw: unknown): OfficialBenchmarkEntry[] {
  if (!raw || typeof raw !== "object") return [];
  const doc = raw as { catalog?: unknown; evidence?: unknown };
  const artifactMeta = indexArtifacts(doc.catalog);
  const evidence = doc.evidence;
  if (!evidence || typeof evidence !== "object") return [];

  const rows: OfficialBenchmarkEntry[] = [];
  for (const [artifactId, rawList] of Object.entries(evidence as Record<string, unknown>)) {
    if (!Array.isArray(rawList)) continue;
    const info = artifactMeta.get(artifactId) ?? { title: artifactId, quantization: "" };
    rawList.forEach((rawItem, idx) => {
      if (!rawItem || typeof rawItem !== "object") return;
      const item = rawItem as RawEvidenceEntry;
      const backends = Array.isArray(item.backends)
        ? item.backends.filter((b): b is string => typeof b === "string" && b.trim().length > 0)
        : [];
      const backend = backends.join(", ") || "unknown";
      const engine = asNonEmptyString(item.engine, "unknown");
      const suite = asNonEmptyString(item.suite, "zh-core");
      const bundleVersion = asNonEmptyString(item.bundle_version, "3.1.0");
      const scorerVersion = asNonEmptyString(item.scorer_version, "phase2.v3");
      const reasoningMode = item.reasoning_mode === "on" ? "on" : "off";
      const speedMetric = item.speed_metric === "output_tps" ? "output_tps" : "decode_tps";
      const passed = asNumberOrNull(item.passed);
      const total = asNumberOrNull(item.total);
      const passRate =
        asNumberOrNull(item.pass_rate) ??
        (passed !== null && total !== null && total > 0 ? passed / total : null);

      rows.push({
        id: `${artifactId}|${idx}|${engine}|${backend}|${reasoningMode}`,
        artifact_id: artifactId,
        model_title: info.title,
        quantization: info.quantization,
        hardware_label: asNonEmptyString(item.hardware_label, "Unknown Hardware"),
        engine,
        backend,
        suite,
        bundle_version: bundleVersion,
        scorer_version: scorerVersion,
        reasoning_mode: reasoningMode,
        speed_metric: speedMetric,
        speed_tps: asNumberOrNull(item.speed_tps),
        passed,
        total,
        pass_rate: passRate,
        peak_mem_bytes: asNumberOrNull(item.peak_mem_bytes),
        measured_at: asNonEmptyString(item.measured_at),
      });
    });
  }

  return rows.sort((a, b) => {
    const rateDiff = (b.pass_rate ?? -1) - (a.pass_rate ?? -1);
    if (Math.abs(rateDiff) > 1e-9) return rateDiff;
    const speedDiff = (b.speed_tps ?? -1) - (a.speed_tps ?? -1);
    if (Math.abs(speedDiff) > 1e-9) return speedDiff;
    return a.artifact_id.localeCompare(b.artifact_id);
  });
}

export function resolveCatalogMetaUrl(
  bundleUrl = process.env.INFERYARD_CATALOG_BUNDLE_URL ?? DEFAULT_CATALOG_BUNDLE_URL,
  explicitMetaUrl = process.env.INFERYARD_CATALOG_META_URL,
): string | null {
  const explicit = explicitMetaUrl?.trim();
  if (explicit) {
    return explicit === "off" || explicit === "disabled" ? null : explicit;
  }
  const normalized = bundleUrl.trim();
  if (!normalized || normalized === "off" || normalized === "disabled") {
    return null;
  }
  if (normalized.endsWith("/catalog.bundle.json")) {
    return `${normalized.slice(0, -"/catalog.bundle.json".length)}/catalog-meta.json`;
  }
  return DEFAULT_CATALOG_META_URL;
}

export async function fetchOfficialCatalogSha256(options?: {
  metaUrl?: string | null;
  fetchImpl?: typeof fetch;
}): Promise<string | null> {
  const url =
    options && "metaUrl" in options ? options.metaUrl : resolveCatalogMetaUrl();
  if (!url) return null;
  const fetchFn = options?.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetchFn(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "InferYard-Website/1",
      },
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { sha256?: unknown };
    return typeof data.sha256 === "string" && SHA256_HEX.test(data.sha256)
      ? data.sha256.toLowerCase()
      : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchOfficialCatalogData(): Promise<OfficialCatalogData> {
  const url = (process.env.INFERYARD_CATALOG_BUNDLE_URL ?? DEFAULT_CATALOG_BUNDLE_URL).trim();
  if (!url || url === "off" || url === "disabled") {
    return { benchmarks: [], artifactMeta: {} };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "InferYard-Website/1",
      },
      signal: controller.signal,
      next: { revalidate: 300 },
    });
    if (!res.ok) return { benchmarks: [], artifactMeta: {} };
    const data: unknown = await res.json();
    return {
      benchmarks: parseOfficialCatalogBundle(data),
      artifactMeta: parseOfficialCatalogMeta(data),
    };
  } catch {
    return { benchmarks: [], artifactMeta: {} };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchOfficialCatalogBrowser(options?: {
  bundleUrl?: string;
  fetchImpl?: typeof fetch;
}): Promise<OfficialCatalogData | null> {
  const url = (
    options?.bundleUrl ??
    process.env.NEXT_PUBLIC_INFERYARD_CATALOG_BUNDLE_URL ??
    DEFAULT_CATALOG_BUNDLE_URL
  ).trim();
  if (!url || url === "off" || url === "disabled") {
    return null;
  }
  const fetchFn = options?.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    // Keep as a CORS simple request (no custom headers) to avoid OPTIONS preflight against R2.
    const res = await fetchFn(url, {
      mode: "cors",
      credentials: "omit",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    const benchmarks = parseOfficialCatalogBundle(data);
    const artifactMeta = parseOfficialCatalogMeta(data);
    if (benchmarks.length === 0 && Object.keys(artifactMeta).length === 0) {
      return null;
    }
    return { benchmarks, artifactMeta };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchOfficialBenchmarks(): Promise<OfficialBenchmarkEntry[]> {
  const { benchmarks } = await fetchOfficialCatalogData();
  return benchmarks;
}
