CREATE TABLE "user_profiles" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "user_profiles_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"github_id" text NOT NULL,
	"github_login" text NOT NULL,
	"display_name" text DEFAULT '' NOT NULL,
	"avatar_url" text DEFAULT '' NOT NULL,
	"bio" text DEFAULT '' NOT NULL,
	"trust_level" text DEFAULT 'standard' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_profiles_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "user_profiles_trust_level_check" CHECK ("user_profiles"."trust_level" in ('standard', 'trusted', 'blocked')),
	CONSTRAINT "user_profiles_bio_len_check" CHECK (char_length("user_profiles"."bio") <= 280)
);
--> statement-breakpoint
ALTER TABLE "user_profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE UNIQUE INDEX "user_profiles_github_id_idx" ON "user_profiles" USING btree ("github_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_profiles_github_login_idx" ON "user_profiles" USING btree ("github_login");--> statement-breakpoint
CREATE TABLE "benchmark_submissions" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "benchmark_submissions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"schema_version" text DEFAULT 'community-submission.v1' NOT NULL,
	"artifact_id" text NOT NULL,
	"model_source_ref" text DEFAULT '' NOT NULL,
	"binding_confidence" text DEFAULT 'catalog_matched' NOT NULL,
	"engine" text NOT NULL,
	"backend" text NOT NULL,
	"suite" text NOT NULL,
	"bundle_version" text NOT NULL,
	"scorer_version" text NOT NULL,
	"reasoning_mode" text NOT NULL,
	"speed_metric" text NOT NULL,
	"speed_tps" double precision,
	"passed" integer,
	"total" integer,
	"pass_rate" double precision,
	"peak_mem_bytes" bigint,
	"hardware_label" text NOT NULL,
	"hardware_class" text NOT NULL,
	"source_manifest_sha256" text NOT NULL,
	"payload" jsonb NOT NULL,
	"visibility" text DEFAULT 'public' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"note_updated_at" timestamp with time zone,
	"status" text DEFAULT 'pending' NOT NULL,
	"reject_reason" text,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "benchmark_submissions_binding_check" CHECK ("benchmark_submissions"."binding_confidence" in ('catalog_matched', 'unmatched_local')),
	CONSTRAINT "benchmark_submissions_reasoning_check" CHECK ("benchmark_submissions"."reasoning_mode" in ('off', 'on')),
	CONSTRAINT "benchmark_submissions_speed_metric_check" CHECK ("benchmark_submissions"."speed_metric" in ('decode_tps', 'output_tps')),
	CONSTRAINT "benchmark_submissions_visibility_check" CHECK ("benchmark_submissions"."visibility" in ('public', 'anonymous')),
	CONSTRAINT "benchmark_submissions_status_check" CHECK ("benchmark_submissions"."status" in ('pending', 'approved', 'rejected', 'withdrawn')),
	CONSTRAINT "benchmark_submissions_note_len_check" CHECK (char_length("benchmark_submissions"."note") <= 280)
);
--> statement-breakpoint
ALTER TABLE "benchmark_submissions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "benchmark_submissions" ADD CONSTRAINT "benchmark_submissions_user_id_user_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user_profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "benchmark_submissions_idempotency_idx" ON "benchmark_submissions" USING btree ("user_id","source_manifest_sha256","artifact_id");--> statement-breakpoint
CREATE INDEX "benchmark_submissions_user_created_idx" ON "benchmark_submissions" USING btree ("user_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "benchmark_submissions_approved_artifact_idx" ON "benchmark_submissions" USING btree ("artifact_id","hardware_class","created_at" DESC NULLS LAST) WHERE "benchmark_submissions"."status" = 'approved';--> statement-breakpoint
CREATE INDEX "benchmark_submissions_pending_idx" ON "benchmark_submissions" USING btree ("created_at" DESC NULLS LAST,"id" DESC NULLS LAST) WHERE "benchmark_submissions"."status" = 'pending';--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."touch_profile_updated_at"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_catalog
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."touch_submission_timestamps"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_catalog
AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.note IS DISTINCT FROM OLD.note THEN
    NEW.note_updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "user_profiles_touch_updated_at"
BEFORE UPDATE ON "public"."user_profiles"
FOR EACH ROW EXECUTE FUNCTION "public"."touch_profile_updated_at"();--> statement-breakpoint
CREATE TRIGGER "benchmark_submissions_touch_updated_at"
BEFORE UPDATE ON "public"."benchmark_submissions"
FOR EACH ROW EXECUTE FUNCTION "public"."touch_submission_timestamps"();--> statement-breakpoint
CREATE VIEW "public"."public_user_profiles" AS
SELECT
  "github_login",
  "display_name",
  "avatar_url",
  "bio",
  "created_at"
FROM "public"."user_profiles"
WHERE "trust_level" <> 'blocked';--> statement-breakpoint
CREATE VIEW "public"."public_benchmark_submissions" AS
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
  s."created_at"
FROM "public"."benchmark_submissions" s
JOIN "public"."user_profiles" p ON p."user_id" = s."user_id"
WHERE s."status" = 'approved' AND p."trust_level" <> 'blocked';--> statement-breakpoint
CREATE VIEW "public"."public_community_aggregates" AS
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
  max(COALESCE(s."reviewed_at", s."created_at")) AS "updated_at"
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
  s."speed_metric";
