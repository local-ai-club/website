export const MAX_BODY_BYTES = 64 * 1024;
export const MAX_SUBMISSIONS_PER_HOUR = 20;

const SHA256_RE = /^[a-f0-9]{64}$/;
const SUPPORTED_SUITE_MAJORS: Record<string, string> = {
  "zh-core": "3",
  "zh-svg-pelican": "1",
  "zh-context-speed": "2026",
  "zh-smoke": "3",
};
const SUPPORTED_SCORERS = new Set(["phase2.v3", "phase2.v2", "phase2.v1"]);

export interface ValidSubmission {
  schema_version: "community-submission.v1";
  source_manifest_sha256: string;
  artifact_id: string;
  model_source_ref: string;
  binding_confidence: "catalog_matched" | "unmatched_local";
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
  peak_gpu_mem_bytes: number | null;
  decode_tps: number | null;
  output_tps: number | null;
  latency_p50_ms: number | null;
  latency_p95_ms: number | null;
  context_size: number | null;
  hardware_label: string;
  hardware_class: string;
  visibility: "public" | "anonymous";
  note: string;
}

function reqString(obj: Record<string, unknown>, key: string, maxLen: number): string {
  const val = obj[key];
  if (typeof val !== "string") throw new Error(`invalid_${key}`);
  const trimmed = val.trim();
  if (trimmed.length === 0 || trimmed.length > maxLen) throw new Error(`invalid_${key}`);
  return trimmed;
}

function optString(obj: Record<string, unknown>, key: string, maxLen: number): string {
  const val = obj[key];
  if (val === undefined) return "";
  if (typeof val !== "string") throw new Error(`invalid_${key}`);
  const trimmed = val.trim();
  if (trimmed.length > maxLen) throw new Error(`invalid_${key}`);
  return trimmed;
}

function nullableNumber(
  obj: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
  integerOnly: boolean,
): number | null {
  if (!(key in obj)) throw new Error(`missing_${key}`);
  const val = obj[key];
  if (val === null) return null;
  if (typeof val !== "number" || !Number.isFinite(val) || val < min || val > max) {
    throw new Error(`invalid_${key}`);
  }
  if (integerOnly && !Number.isInteger(val)) throw new Error(`invalid_${key}`);
  return val;
}

function optionalNumber(
  obj: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
  integerOnly: boolean,
): number | null {
  return obj[key] === undefined ? null : nullableNumber(obj, key, min, max, integerOnly);
}

export function parseCommunitySubmission(raw: unknown): ValidSubmission {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("invalid_json_object");
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== "community-submission.v1") {
    throw new Error("unsupported_schema_version");
  }
  const rawSha = obj.source_manifest_sha256;
  if (typeof rawSha !== "string" || !SHA256_RE.test(rawSha)) {
    throw new Error("invalid_source_manifest_sha256");
  }

  const artifactId = reqString(obj, "artifact_id", 160);
  const engine = reqString(obj, "engine", 64);
  const backend = reqString(obj, "backend", 64);
  const suite = reqString(obj, "suite", 64);
  const bundleVersion = reqString(obj, "bundle_version", 32);
  const scorerVersion = reqString(obj, "scorer_version", 32);
  const hardwareLabel = reqString(obj, "hardware_label", 160);
  const hardwareClass = reqString(obj, "hardware_class", 120);

  const wantMajor = SUPPORTED_SUITE_MAJORS[suite];
  if (!wantMajor || bundleVersion.split(".")[0] !== wantMajor) {
    throw new Error("unsupported_suite_or_bundle_version");
  }
  if (!SUPPORTED_SCORERS.has(scorerVersion)) {
    throw new Error("unsupported_scorer_version");
  }

  const reasoningMode = obj.reasoning_mode;
  if (reasoningMode !== "off" && reasoningMode !== "on") throw new Error("invalid_reasoning_mode");
  const speedMetric = obj.speed_metric;
  if (speedMetric !== "decode_tps" && speedMetric !== "output_tps") throw new Error("invalid_speed_metric");

  const binding = obj.binding_confidence === undefined ? "catalog_matched" : obj.binding_confidence;
  if (binding !== "catalog_matched" && binding !== "unmatched_local") throw new Error("invalid_binding_confidence");
  const visibility = obj.visibility === undefined ? "public" : obj.visibility;
  if (visibility !== "public" && visibility !== "anonymous") throw new Error("invalid_visibility");

  return {
    schema_version: "community-submission.v1",
    source_manifest_sha256: rawSha,
    artifact_id: artifactId,
    model_source_ref: optString(obj, "model_source_ref", 320),
    binding_confidence: binding,
    engine,
    backend,
    suite,
    bundle_version: bundleVersion,
    scorer_version: scorerVersion,
    reasoning_mode: reasoningMode,
    speed_metric: speedMetric,
    speed_tps: nullableNumber(obj, "speed_tps", 0.0001, 100000, false),
    passed: nullableNumber(obj, "passed", 0, 100000, true),
    total: nullableNumber(obj, "total", 1, 100000, true),
    pass_rate: nullableNumber(obj, "pass_rate", 0, 1, false),
    peak_mem_bytes: nullableNumber(obj, "peak_mem_bytes", 0, Number.MAX_SAFE_INTEGER, true),
    peak_gpu_mem_bytes: optionalNumber(obj, "peak_gpu_mem_bytes", 0, Number.MAX_SAFE_INTEGER, true),
    decode_tps: optionalNumber(obj, "decode_tps", 0.0001, 100000, false),
    output_tps: optionalNumber(obj, "output_tps", 0.0001, 100000, false),
    latency_p50_ms: optionalNumber(obj, "latency_p50_ms", 0, 86_400_000, false),
    latency_p95_ms: optionalNumber(obj, "latency_p95_ms", 0, 86_400_000, false),
    context_size: optionalNumber(obj, "context_size", 1, 10_000_000, true),
    hardware_label: hardwareLabel,
    hardware_class: hardwareClass,
    visibility,
    note: optString(obj, "note", 280),
  };
}
