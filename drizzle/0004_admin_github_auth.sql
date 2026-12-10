CREATE TABLE "admin_github_accounts" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "admin_github_accounts_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"github_id" text NOT NULL,
	"github_login" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_github_accounts_github_id_check" CHECK (char_length(trim("admin_github_accounts"."github_id")) > 0),
	CONSTRAINT "admin_github_accounts_github_login_check" CHECK (char_length(trim("admin_github_accounts"."github_login")) > 0),
	CONSTRAINT "admin_github_accounts_note_len_check" CHECK (char_length("admin_github_accounts"."note") <= 280)
);--> statement-breakpoint
ALTER TABLE "admin_github_accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE UNIQUE INDEX "admin_github_accounts_github_id_idx" ON "admin_github_accounts" USING btree ("github_id");--> statement-breakpoint
INSERT INTO "public"."admin_github_accounts" ("github_id", "github_login", "enabled", "note")
VALUES ('24563928', 'sunny0826', true, 'Initial site owner')
ON CONFLICT ("github_id") DO NOTHING;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."admin_queue_counts"()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
  SELECT jsonb_build_object(
    'pending', COALESCE(COUNT(*) FILTER (WHERE "status" = 'pending'), 0),
    'approved', COALESCE(COUNT(*) FILTER (WHERE "status" = 'approved'), 0),
    'rejected', COALESCE(COUNT(*) FILTER (WHERE "status" = 'rejected'), 0),
    'archived', COALESCE(COUNT(*) FILTER (WHERE "status" = 'archived'), 0)
  )
  FROM "public"."feed_items";
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."admin_list_queue_items"(
  p_status text DEFAULT 'pending',
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 20,
  p_source_id integer DEFAULT NULL,
  p_item_type text DEFAULT NULL,
  p_q text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_page integer := GREATEST(COALESCE(p_page, 1), 1);
  v_size integer := LEAST(GREATEST(COALESCE(p_page_size, 20), 1), 100);
  v_offset integer := (v_page - 1) * v_size;
  v_pattern text := NULL;
  v_total integer := 0;
  v_items jsonb := '[]'::jsonb;
BEGIN
  IF p_q IS NOT NULL AND length(trim(p_q)) > 0 THEN
    v_pattern := '%' || replace(replace(replace(trim(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  END IF;

  SELECT COUNT(*)::int INTO v_total
  FROM "public"."feed_items" f
  WHERE f."status" = p_status
    AND (p_source_id IS NULL OR f."source_id" = p_source_id)
    AND (p_item_type IS NULL OR f."item_type" = p_item_type)
    AND (v_pattern IS NULL OR f."title" ILIKE v_pattern ESCAPE '\' OR COALESCE(f."title_zh", '') ILIKE v_pattern ESCAPE '\');

  IF p_status = 'pending' THEN
    SELECT COALESCE(jsonb_agg(row_data ORDER BY rn), '[]'::jsonb) INTO v_items
    FROM (
      SELECT
        ROW_NUMBER() OVER (
          ORDER BY
            CASE f."raw"->'triage'->>'verdict'
              WHEN 'approve' THEN 0
              WHEN 'maybe' THEN 1
              WHEN 'reject' THEN 3
              ELSE 2
            END ASC,
            f."score" DESC,
            f."published_at" DESC NULLS LAST,
            f."id" DESC
        ) AS rn,
        jsonb_build_object(
        'id', f."id",
        'source_id', f."source_id",
        'source_name', s."name",
        'url', f."url",
        'canonical_url', f."canonical_url",
        'title', f."title",
        'title_zh', f."title_zh",
        'excerpt', f."excerpt",
        'summary_zh', f."summary_zh",
        'author', f."author",
        'published_at', f."published_at",
        'item_type', f."item_type",
        'score', f."score",
        'status', f."status",
        'reject_reason', f."reject_reason",
        'is_featured', f."is_featured",
        'topic_slugs', f."topic_slugs",
        'approved_at', f."approved_at",
        'decided_at', f."decided_at",
        'raw', f."raw",
        'created_at', f."created_at",
        'updated_at', f."updated_at"
      ) AS row_data
      FROM "public"."feed_items" f
      INNER JOIN "public"."sources" s ON s."id" = f."source_id"
      WHERE f."status" = 'pending'
        AND (p_source_id IS NULL OR f."source_id" = p_source_id)
        AND (p_item_type IS NULL OR f."item_type" = p_item_type)
        AND (v_pattern IS NULL OR f."title" ILIKE v_pattern ESCAPE '\' OR COALESCE(f."title_zh", '') ILIKE v_pattern ESCAPE '\')
      ORDER BY
        CASE f."raw"->'triage'->>'verdict'
          WHEN 'approve' THEN 0
          WHEN 'maybe' THEN 1
          WHEN 'reject' THEN 3
          ELSE 2
        END ASC,
        f."score" DESC,
        f."published_at" DESC NULLS LAST,
        f."id" DESC
      LIMIT v_size OFFSET v_offset
    ) sub;
  ELSE
    SELECT COALESCE(jsonb_agg(row_data ORDER BY rn), '[]'::jsonb) INTO v_items
    FROM (
      SELECT
        ROW_NUMBER() OVER (
          ORDER BY
            f."decided_at" DESC NULLS LAST,
            f."id" DESC
        ) AS rn,
        jsonb_build_object(
        'id', f."id",
        'source_id', f."source_id",
        'source_name', s."name",
        'url', f."url",
        'canonical_url', f."canonical_url",
        'title', f."title",
        'title_zh', f."title_zh",
        'excerpt', f."excerpt",
        'summary_zh', f."summary_zh",
        'author', f."author",
        'published_at', f."published_at",
        'item_type', f."item_type",
        'score', f."score",
        'status', f."status",
        'reject_reason', f."reject_reason",
        'is_featured', f."is_featured",
        'topic_slugs', f."topic_slugs",
        'approved_at', f."approved_at",
        'decided_at', f."decided_at",
        'raw', f."raw",
        'created_at', f."created_at",
        'updated_at', f."updated_at"
      ) AS row_data
      FROM "public"."feed_items" f
      INNER JOIN "public"."sources" s ON s."id" = f."source_id"
      WHERE f."status" = p_status
        AND (p_source_id IS NULL OR f."source_id" = p_source_id)
        AND (p_item_type IS NULL OR f."item_type" = p_item_type)
        AND (v_pattern IS NULL OR f."title" ILIKE v_pattern ESCAPE '\' OR COALESCE(f."title_zh", '') ILIKE v_pattern ESCAPE '\')
      ORDER BY
        f."decided_at" DESC NULLS LAST,
        f."id" DESC
      LIMIT v_size OFFSET v_offset
    ) sub;
  END IF;

  RETURN jsonb_build_object('items', v_items, 'total', v_total);
END;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."admin_get_queue_item"(p_id integer)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
  SELECT jsonb_build_object(
    'id', f."id",
    'source_id', f."source_id",
    'source_name', s."name",
    'url', f."url",
    'canonical_url', f."canonical_url",
    'title', f."title",
    'title_zh', f."title_zh",
    'excerpt', f."excerpt",
    'summary_zh', f."summary_zh",
    'author', f."author",
    'published_at', f."published_at",
    'item_type', f."item_type",
    'score', f."score",
    'status', f."status",
    'reject_reason', f."reject_reason",
    'is_featured', f."is_featured",
    'topic_slugs', f."topic_slugs",
    'approved_at', f."approved_at",
    'decided_at', f."decided_at",
    'raw', f."raw",
    'created_at', f."created_at",
    'updated_at', f."updated_at"
  )
  FROM "public"."feed_items" f
  INNER JOIN "public"."sources" s ON s."id" = f."source_id"
  WHERE f."id" = p_id
  LIMIT 1;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."admin_benchmark_counts"()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
  SELECT jsonb_build_object(
    'pending', COALESCE(COUNT(*) FILTER (WHERE "status" = 'pending'), 0),
    'approved', COALESCE(COUNT(*) FILTER (WHERE "status" = 'approved'), 0),
    'rejected', COALESCE(COUNT(*) FILTER (WHERE "status" = 'rejected'), 0),
    'withdrawn', COALESCE(COUNT(*) FILTER (WHERE "status" = 'withdrawn'), 0)
  )
  FROM "public"."benchmark_submissions";
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."admin_list_benchmark_submissions"(
  p_status text DEFAULT 'pending',
  p_limit integer DEFAULT 100
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
  SELECT COALESCE(jsonb_agg(row_data ORDER BY rn), '[]'::jsonb)
  FROM (
    SELECT
      ROW_NUMBER() OVER (ORDER BY b."created_at" DESC, b."id" DESC) AS rn,
      jsonb_build_object(
      'id', b."id",
      'user_id', b."user_id",
      'github_login', u."github_login",
      'trust_level', u."trust_level",
      'artifact_id', b."artifact_id",
      'binding_confidence', b."binding_confidence",
      'engine', b."engine",
      'backend', b."backend",
      'suite', b."suite",
      'bundle_version', b."bundle_version",
      'scorer_version', b."scorer_version",
      'reasoning_mode', b."reasoning_mode",
      'speed_metric', b."speed_metric",
      'speed_tps', b."speed_tps",
      'passed', b."passed",
      'total', b."total",
      'pass_rate', b."pass_rate",
      'hardware_label', b."hardware_label",
      'hardware_class', b."hardware_class",
      'visibility', b."visibility",
      'note', b."note",
      'status', b."status",
      'reject_reason', b."reject_reason",
      'reviewed_at', b."reviewed_at",
      'created_at', b."created_at"
    ) AS row_data
    FROM "public"."benchmark_submissions" b
    INNER JOIN "public"."user_profiles" u ON u."user_id" = b."user_id"
    WHERE b."status" = p_status
    ORDER BY b."created_at" DESC, b."id" DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 200)
  ) sub;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."admin_source_feed_counts"(p_source_id integer)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
  SELECT jsonb_build_object(
    'total', COALESCE(COUNT(*), 0),
    'approved', COALESCE(COUNT(*) FILTER (WHERE "status" = 'approved'), 0)
  )
  FROM "public"."feed_items"
  WHERE "source_id" = p_source_id;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."admin_next_topic_sort_order"()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
  SELECT COALESCE(MAX("sort_order"), 0) + 1 FROM "public"."topics";
$$;--> statement-breakpoint
DO $$
BEGIN
  REVOKE ALL ON TABLE "public"."admin_github_accounts" FROM PUBLIC;
  REVOKE ALL ON SEQUENCE "public"."admin_github_accounts_id_seq" FROM PUBLIC;
  REVOKE ALL ON FUNCTION "public"."admin_queue_counts"() FROM PUBLIC;
  REVOKE ALL ON FUNCTION "public"."admin_list_queue_items"(text, integer, integer, integer, text, text) FROM PUBLIC;
  REVOKE ALL ON FUNCTION "public"."admin_get_queue_item"(integer) FROM PUBLIC;
  REVOKE ALL ON FUNCTION "public"."admin_benchmark_counts"() FROM PUBLIC;
  REVOKE ALL ON FUNCTION "public"."admin_list_benchmark_submissions"(text, integer) FROM PUBLIC;
  REVOKE ALL ON FUNCTION "public"."admin_source_feed_counts"(integer) FROM PUBLIC;
  REVOKE ALL ON FUNCTION "public"."admin_next_topic_sort_order"() FROM PUBLIC;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE "public"."admin_github_accounts" FROM anon;
    REVOKE ALL ON SEQUENCE "public"."admin_github_accounts_id_seq" FROM anon;
    REVOKE ALL ON FUNCTION "public"."admin_queue_counts"() FROM anon;
    REVOKE ALL ON FUNCTION "public"."admin_list_queue_items"(text, integer, integer, integer, text, text) FROM anon;
    REVOKE ALL ON FUNCTION "public"."admin_get_queue_item"(integer) FROM anon;
    REVOKE ALL ON FUNCTION "public"."admin_benchmark_counts"() FROM anon;
    REVOKE ALL ON FUNCTION "public"."admin_list_benchmark_submissions"(text, integer) FROM anon;
    REVOKE ALL ON FUNCTION "public"."admin_source_feed_counts"(integer) FROM anon;
    REVOKE ALL ON FUNCTION "public"."admin_next_topic_sort_order"() FROM anon;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "public"."admin_github_accounts" FROM authenticated;
    REVOKE ALL ON SEQUENCE "public"."admin_github_accounts_id_seq" FROM authenticated;
    REVOKE ALL ON FUNCTION "public"."admin_queue_counts"() FROM authenticated;
    REVOKE ALL ON FUNCTION "public"."admin_list_queue_items"(text, integer, integer, integer, text, text) FROM authenticated;
    REVOKE ALL ON FUNCTION "public"."admin_get_queue_item"(integer) FROM authenticated;
    REVOKE ALL ON FUNCTION "public"."admin_benchmark_counts"() FROM authenticated;
    REVOKE ALL ON FUNCTION "public"."admin_list_benchmark_submissions"(text, integer) FROM authenticated;
    REVOKE ALL ON FUNCTION "public"."admin_source_feed_counts"(integer) FROM authenticated;
    REVOKE ALL ON FUNCTION "public"."admin_next_topic_sort_order"() FROM authenticated;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION "public"."admin_queue_counts"() TO service_role;
    GRANT EXECUTE ON FUNCTION "public"."admin_list_queue_items"(text, integer, integer, integer, text, text) TO service_role;
    GRANT EXECUTE ON FUNCTION "public"."admin_get_queue_item"(integer) TO service_role;
    GRANT EXECUTE ON FUNCTION "public"."admin_benchmark_counts"() TO service_role;
    GRANT EXECUTE ON FUNCTION "public"."admin_list_benchmark_submissions"(text, integer) TO service_role;
    GRANT EXECUTE ON FUNCTION "public"."admin_source_feed_counts"(integer) TO service_role;
    GRANT EXECUTE ON FUNCTION "public"."admin_next_topic_sort_order"() TO service_role;
  END IF;

  IF to_regprocedure('auth.uid()') IS NOT NULL AND to_regclass('auth.identities') IS NOT NULL THEN
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION "public"."am_i_admin"()
      RETURNS boolean
      LANGUAGE plpgsql
      STABLE
      SECURITY DEFINER
      SET search_path = public, auth, pg_catalog
      AS $body$
      DECLARE
        v_uid uuid := auth.uid();
      BEGIN
        IF v_uid IS NULL THEN
          RETURN false;
        END IF;

        RETURN EXISTS (
          SELECT 1
          FROM "auth"."identities" i
          INNER JOIN "public"."admin_github_accounts" a
            ON a."github_id" = COALESCE(
              NULLIF(i.provider_id, ''),
              NULLIF(i.identity_data->>'provider_id', ''),
              NULLIF(i.identity_data->>'sub', '')
            )
          WHERE i.user_id = v_uid
            AND i.provider = 'github'
            AND a."enabled" = true
        );
      END;
      $body$;
    $fn$;

    REVOKE ALL ON FUNCTION "public"."am_i_admin"() FROM PUBLIC;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      REVOKE ALL ON FUNCTION "public"."am_i_admin"() FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      GRANT EXECUTE ON FUNCTION "public"."am_i_admin"() TO authenticated;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
      GRANT EXECUTE ON FUNCTION "public"."am_i_admin"() TO service_role;
    END IF;
  END IF;
END $$;
