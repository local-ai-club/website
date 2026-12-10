// Supabase Edge Function: authenticated ingestion gate for InferYard community-submission.v1.
// Deploy with: supabase functions deploy inferyard-submit --no-verify-jwt
// (JWT is verified explicitly against Supabase Auth inside the handler.)

import { createClient } from "jsr:@supabase/supabase-js@2";

const MAX_BODY_BYTES = 64 * 1024;
const MAX_SUBMISSIONS_PER_HOUR = 20;
const SHA256_RE = /^[a-f0-9]{64}$/;
const SUPPORTED_SUITE_MAJORS: Record<string, string> = {
  "zh-core": "3",
  "zh-svg-pelican": "1",
  "zh-context-speed": "2026",
  "zh-smoke": "3",
};
const SUPPORTED_SCORERS = new Set(["phase2.v3", "phase2.v2", "phase2.v1"]);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface ValidSubmission {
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
  hardware_label: string;
  hardware_class: string;
  visibility: "public" | "anonymous";
  note: string;
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" },
  });
}

function trimStr(val: unknown, maxLen: number): string {
  return typeof val === "string" ? val.trim().slice(0, maxLen) : "";
}

function finiteOrNull(val: unknown, min: number, max: number): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val !== "number" || !Number.isFinite(val) || val < min || val > max) {
    throw new Error("invalid_numeric_field");
  }
  return val;
}

function intOrNull(val: unknown, min: number, max: number): number | null {
  const n = finiteOrNull(val, min, max);
  if (n !== null && !Number.isInteger(n)) throw new Error("invalid_integer_field");
  return n;
}

function parseSubmission(raw: unknown): ValidSubmission {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("invalid_json_object");
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== "community-submission.v1") {
    throw new Error("unsupported_schema_version");
  }
  const manifestSha = trimStr(obj.source_manifest_sha256, 64).toLowerCase();
  if (!SHA256_RE.test(manifestSha)) throw new Error("invalid_source_manifest_sha256");

  const artifactId = trimStr(obj.artifact_id, 160);
  const engine = trimStr(obj.engine, 64);
  const backend = trimStr(obj.backend, 64);
  const suite = trimStr(obj.suite, 64);
  const bundleVersion = trimStr(obj.bundle_version, 32);
  const scorerVersion = trimStr(obj.scorer_version, 32);
  const hardwareLabel = trimStr(obj.hardware_label, 160);
  const hardwareClass = trimStr(obj.hardware_class, 120);
  if (!artifactId || !engine || !backend || !suite || !bundleVersion || !scorerVersion || !hardwareLabel || !hardwareClass) {
    throw new Error("missing_required_fields");
  }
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

  const binding = obj.binding_confidence ?? "catalog_matched";
  if (binding !== "catalog_matched" && binding !== "unmatched_local") throw new Error("invalid_binding_confidence");
  const visibility = obj.visibility ?? "public";
  if (visibility !== "public" && visibility !== "anonymous") throw new Error("invalid_visibility");

  const note = typeof obj.note === "string" ? obj.note.trim() : "";
  if (note.length > 280) throw new Error("note_too_long");

  return {
    schema_version: "community-submission.v1",
    source_manifest_sha256: manifestSha,
    artifact_id: artifactId,
    model_source_ref: trimStr(obj.model_source_ref, 320),
    binding_confidence: binding,
    engine,
    backend,
    suite,
    bundle_version: bundleVersion,
    scorer_version: scorerVersion,
    reasoning_mode: reasoningMode,
    speed_metric: speedMetric,
    speed_tps: finiteOrNull(obj.speed_tps, 0.0001, 100000),
    passed: intOrNull(obj.passed, 0, 100000),
    total: intOrNull(obj.total, 1, 100000),
    pass_rate: finiteOrNull(obj.pass_rate, 0, 1),
    peak_mem_bytes: intOrNull(obj.peak_mem_bytes, 0, Number.MAX_SAFE_INTEGER),
    hardware_label: hardwareLabel,
    hardware_class: hardwareClass,
    visibility,
    note,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return jsonResponse({ error: "missing_bearer_token" }, 401);
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return jsonResponse({ error: "empty_bearer_token" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "server_not_configured" }, 500);
  }

  const rawBytes = new Uint8Array(await req.arrayBuffer());
  if (rawBytes.byteLength === 0 || rawBytes.byteLength > MAX_BODY_BYTES) {
    return jsonResponse({ error: "payload_size_out_of_range", max_bytes: MAX_BODY_BYTES }, 413);
  }

  let submission: ValidSubmission;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(rawBytes));
    submission = parseSubmission(parsed);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "invalid_payload" }, 400);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: authErr } = await adminClient.auth.getUser(token);
  if (authErr || !userData?.user) {
    return jsonResponse({ error: "invalid_or_expired_token" }, 401);
  }
  const user = userData.user;

  // Ensure profile exists for accounts that signed up before trigger creation.
  await adminClient.rpc("sync_profile_from_auth_user", {
    p_user_id: user.id,
    p_meta: user.user_metadata ?? {},
  });

  const { data: profile, error: profErr } = await adminClient
    .from("user_profiles")
    .select("user_id, trust_level")
    .eq("user_id", user.id)
    .single();
  if (profErr || !profile) {
    return jsonResponse({ error: "profile_unavailable" }, 500);
  }
  if (profile.trust_level === "blocked") {
    return jsonResponse({ error: "account_blocked" }, 403);
  }

  // Idempotency check: never duplicate and never resurrect withdrawn submissions.
  const { data: existing } = await adminClient
    .from("benchmark_submissions")
    .select("id, status, visibility")
    .eq("user_id", user.id)
    .eq("source_manifest_sha256", submission.source_manifest_sha256)
    .eq("artifact_id", submission.artifact_id)
    .maybeSingle();

  if (existing) {
    if (existing.status === "withdrawn") {
      return jsonResponse({ error: "already_withdrawn", submission_id: existing.id }, 409);
    }
    return jsonResponse({
      outcome: "duplicate",
      submission_id: existing.id,
      status: existing.status,
      visibility: existing.visibility,
    });
  }

  // Per-account hourly rate limit.
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count: recentCount, error: countErr } = await adminClient
    .from("benchmark_submissions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", oneHourAgo);
  if (countErr) {
    return jsonResponse({ error: "rate_limit_check_failed" }, 500);
  }
  if ((recentCount ?? 0) >= MAX_SUBMISSIONS_PER_HOUR) {
    return jsonResponse({ error: "rate_limit_exceeded", limit_per_hour: MAX_SUBMISSIONS_PER_HOUR }, 429);
  }

  const initialStatus =
    profile.trust_level === "trusted" && submission.binding_confidence === "catalog_matched"
      ? "approved"
      : "pending";

  const { data: inserted, error: insertErr } = await adminClient
    .from("benchmark_submissions")
    .insert({
      user_id: user.id,
      schema_version: submission.schema_version,
      artifact_id: submission.artifact_id,
      model_source_ref: submission.model_source_ref,
      binding_confidence: submission.binding_confidence,
      engine: submission.engine,
      backend: submission.backend,
      suite: submission.suite,
      bundle_version: submission.bundle_version,
      scorer_version: submission.scorer_version,
      reasoning_mode: submission.reasoning_mode,
      speed_metric: submission.speed_metric,
      speed_tps: submission.speed_tps,
      passed: submission.passed,
      total: submission.total,
      pass_rate: submission.pass_rate,
      peak_mem_bytes: submission.peak_mem_bytes,
      hardware_label: submission.hardware_label,
      hardware_class: submission.hardware_class,
      source_manifest_sha256: submission.source_manifest_sha256,
      payload: submission,
      visibility: submission.visibility,
      note: submission.note,
      status: initialStatus,
      reviewed_at: initialStatus === "approved" ? new Date().toISOString() : null,
    })
    .select("id, status, visibility")
    .single();

  if (insertErr || !inserted) {
    return jsonResponse({ error: "insert_failed", details: insertErr?.message ?? "unknown" }, 500);
  }

  return jsonResponse(
    {
      outcome: "created",
      submission_id: inserted.id,
      status: inserted.status,
      visibility: inserted.visibility,
    },
    201,
  );
});
