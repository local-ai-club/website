ALTER TABLE "benchmark_submissions" ADD COLUMN "peak_gpu_mem_bytes" bigint;--> statement-breakpoint
ALTER TABLE "benchmark_submissions" ADD COLUMN "decode_tps" double precision;--> statement-breakpoint
ALTER TABLE "benchmark_submissions" ADD COLUMN "output_tps" double precision;--> statement-breakpoint
ALTER TABLE "benchmark_submissions" ADD COLUMN "latency_p50_ms" double precision;--> statement-breakpoint
ALTER TABLE "benchmark_submissions" ADD COLUMN "latency_p95_ms" double precision;--> statement-breakpoint
ALTER TABLE "benchmark_submissions" ADD COLUMN "context_size" integer;--> statement-breakpoint
ALTER TABLE "benchmark_submissions" ADD CONSTRAINT "benchmark_submissions_metrics_nonneg_check" CHECK (coalesce("benchmark_submissions"."peak_gpu_mem_bytes", 0) >= 0 and coalesce("benchmark_submissions"."decode_tps", 0) >= 0 and coalesce("benchmark_submissions"."output_tps", 0) >= 0 and coalesce("benchmark_submissions"."latency_p50_ms", 0) >= 0 and coalesce("benchmark_submissions"."latency_p95_ms", 0) >= 0 and coalesce("benchmark_submissions"."context_size", 1) >= 1);--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."fill_submission_report_metrics"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_catalog
AS $$
BEGIN
  NEW."peak_gpu_mem_bytes" := COALESCE(NEW."peak_gpu_mem_bytes", NULLIF(NEW."payload"->>'peak_gpu_mem_bytes', '')::bigint);
  NEW."decode_tps" := COALESCE(NEW."decode_tps", NULLIF(NEW."payload"->>'decode_tps', '')::double precision);
  NEW."output_tps" := COALESCE(NEW."output_tps", NULLIF(NEW."payload"->>'output_tps', '')::double precision);
  NEW."latency_p50_ms" := COALESCE(NEW."latency_p50_ms", NULLIF(NEW."payload"->>'latency_p50_ms', '')::double precision);
  NEW."latency_p95_ms" := COALESCE(NEW."latency_p95_ms", NULLIF(NEW."payload"->>'latency_p95_ms', '')::double precision);
  NEW."context_size" := COALESCE(NEW."context_size", NULLIF(NEW."payload"->>'context_size', '')::integer);
  IF NEW."speed_metric" = 'decode_tps' THEN
    NEW."decode_tps" := COALESCE(NEW."decode_tps", NEW."speed_tps");
  ELSIF NEW."speed_metric" = 'output_tps' THEN
    NEW."output_tps" := COALESCE(NEW."output_tps", NEW."speed_tps");
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "benchmark_submissions_fill_report_metrics"
BEFORE INSERT ON "public"."benchmark_submissions"
FOR EACH ROW EXECUTE FUNCTION "public"."fill_submission_report_metrics"();--> statement-breakpoint
UPDATE "public"."benchmark_submissions"
SET
  "decode_tps" = CASE WHEN "speed_metric" = 'decode_tps' THEN "speed_tps" ELSE "decode_tps" END,
  "output_tps" = CASE WHEN "speed_metric" = 'output_tps' THEN "speed_tps" ELSE "output_tps" END
WHERE "speed_tps" IS NOT NULL;--> statement-breakpoint
CREATE OR REPLACE VIEW "public"."public_benchmark_submissions" AS
SELECT
  s."id",
  s."artifact_id",
  s."engine",
  s."backend",
  s."suite",
  s."bundle_version",
  s."scorer_version",
  s."reasoning_mode",
  s."speed_metric",
  s."speed_tps",
  s."passed",
  s."total",
  s."pass_rate",
  s."peak_mem_bytes",
  s."hardware_label",
  s."hardware_class",
  s."visibility",
  CASE WHEN s."visibility" = 'public' THEN p."github_login" ELSE NULL END AS "submitter_login",
  CASE WHEN s."visibility" = 'public' THEN p."avatar_url" ELSE NULL END AS "submitter_avatar_url",
  COALESCE(s."reviewed_at", s."created_at") AS "verified_at",
  s."created_at",
  s."peak_gpu_mem_bytes",
  s."decode_tps",
  s."output_tps",
  s."latency_p50_ms",
  s."latency_p95_ms",
  s."context_size"
FROM "public"."benchmark_submissions" s
JOIN "public"."user_profiles" p ON p."user_id" = s."user_id"
WHERE s."status" = 'approved' AND p."trust_level" <> 'blocked';--> statement-breakpoint
CREATE OR REPLACE VIEW "public"."public_community_aggregates" AS
SELECT
  s."artifact_id",
  s."hardware_class",
  s."engine",
  s."backend",
  s."suite",
  s."bundle_version",
  s."scorer_version",
  s."reasoning_mode",
  s."speed_metric",
  percentile_cont(0.5) WITHIN GROUP (ORDER BY s."speed_tps") AS "median_tps",
  percentile_cont(0.25) WITHIN GROUP (ORDER BY s."speed_tps") AS "p25_tps",
  percentile_cont(0.75) WITHIN GROUP (ORDER BY s."speed_tps") AS "p75_tps",
  percentile_cont(0.5) WITHIN GROUP (ORDER BY s."pass_rate") FILTER (WHERE s."pass_rate" IS NOT NULL) AS "median_pass_rate",
  count(*)::int AS "sample_count",
  count(DISTINCT s."user_id")::int AS "contributor_count",
  max(COALESCE(s."reviewed_at", s."created_at")) AS "updated_at",
  percentile_cont(0.5) WITHIN GROUP (ORDER BY s."peak_mem_bytes") FILTER (WHERE s."peak_mem_bytes" IS NOT NULL) AS "median_peak_mem_bytes",
  percentile_cont(0.5) WITHIN GROUP (ORDER BY s."peak_gpu_mem_bytes") FILTER (WHERE s."peak_gpu_mem_bytes" IS NOT NULL) AS "median_peak_gpu_mem_bytes",
  percentile_cont(0.5) WITHIN GROUP (ORDER BY s."latency_p50_ms") FILTER (WHERE s."latency_p50_ms" IS NOT NULL) AS "median_latency_p50_ms"
FROM "public"."benchmark_submissions" s
JOIN "public"."user_profiles" p ON p."user_id" = s."user_id"
WHERE s."status" = 'approved'
  AND s."binding_confidence" = 'catalog_matched'
  AND p."trust_level" <> 'blocked'
  AND s."speed_tps" IS NOT NULL
GROUP BY
  s."artifact_id",
  s."hardware_class",
  s."engine",
  s."backend",
  s."suite",
  s."bundle_version",
  s."scorer_version",
  s."reasoning_mode",
  s."speed_metric";--> statement-breakpoint
REVOKE ALL ON FUNCTION "public"."fill_submission_report_metrics"() FROM PUBLIC;
