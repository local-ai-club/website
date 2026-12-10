CREATE OR REPLACE FUNCTION "public"."ingest_benchmark_submission"(
  p_user_id uuid,
  p_payload jsonb,
  p_hourly_limit integer DEFAULT 20
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_trust text;
  v_existing record;
  v_recent integer;
  v_status text;
  v_inserted record;
  v_manifest_sha text := p_payload->>'source_manifest_sha256';
  v_artifact_id text := p_payload->>'artifact_id';
  v_binding text := COALESCE(NULLIF(p_payload->>'binding_confidence', ''), 'catalog_matched');
BEGIN
  -- Serialize concurrent submissions per account via row lock on user_profiles.
  SELECT "trust_level" INTO v_trust
  FROM "public"."user_profiles"
  WHERE "user_id" = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('outcome', 'error', 'error', 'profile_unavailable', 'http_status', 403);
  END IF;

  IF v_trust = 'blocked' THEN
    RETURN jsonb_build_object('outcome', 'error', 'error', 'account_blocked', 'http_status', 403);
  END IF;

  SELECT "id", "status", "visibility" INTO v_existing
  FROM "public"."benchmark_submissions"
  WHERE "user_id" = p_user_id
    AND "source_manifest_sha256" = v_manifest_sha
    AND "artifact_id" = v_artifact_id;

  IF FOUND THEN
    IF v_existing."status" = 'withdrawn' THEN
      RETURN jsonb_build_object(
        'outcome', 'error',
        'error', 'already_withdrawn',
        'submission_id', v_existing."id",
        'http_status', 409
      );
    END IF;
    RETURN jsonb_build_object(
      'outcome', 'duplicate',
      'submission_id', v_existing."id",
      'status', v_existing."status",
      'visibility', v_existing."visibility",
      'http_status', 200
    );
  END IF;

  SELECT count(*)::int INTO v_recent
  FROM "public"."benchmark_submissions"
  WHERE "user_id" = p_user_id
    AND "created_at" >= now() - interval '1 hour';

  IF v_recent >= p_hourly_limit THEN
    RETURN jsonb_build_object(
      'outcome', 'error',
      'error', 'rate_limit_exceeded',
      'limit_per_hour', p_hourly_limit,
      'http_status', 429
    );
  END IF;

  v_status := CASE
    WHEN v_trust = 'trusted' AND v_binding = 'catalog_matched' THEN 'approved'
    ELSE 'pending'
  END;

  INSERT INTO "public"."benchmark_submissions" (
    "user_id",
    "schema_version",
    "artifact_id",
    "model_source_ref",
    "binding_confidence",
    "engine",
    "backend",
    "suite",
    "bundle_version",
    "scorer_version",
    "reasoning_mode",
    "speed_metric",
    "speed_tps",
    "passed",
    "total",
    "pass_rate",
    "peak_mem_bytes",
    "hardware_label",
    "hardware_class",
    "source_manifest_sha256",
    "payload",
    "visibility",
    "note",
    "status",
    "reviewed_at"
  ) VALUES (
    p_user_id,
    p_payload->>'schema_version',
    v_artifact_id,
    COALESCE(p_payload->>'model_source_ref', ''),
    v_binding,
    p_payload->>'engine',
    p_payload->>'backend',
    p_payload->>'suite',
    p_payload->>'bundle_version',
    p_payload->>'scorer_version',
    p_payload->>'reasoning_mode',
    p_payload->>'speed_metric',
    NULLIF(p_payload->>'speed_tps', '')::double precision,
    NULLIF(p_payload->>'passed', '')::integer,
    NULLIF(p_payload->>'total', '')::integer,
    NULLIF(p_payload->>'pass_rate', '')::double precision,
    NULLIF(p_payload->>'peak_mem_bytes', '')::bigint,
    p_payload->>'hardware_label',
    p_payload->>'hardware_class',
    v_manifest_sha,
    p_payload,
    COALESCE(NULLIF(p_payload->>'visibility', ''), 'public'),
    COALESCE(p_payload->>'note', ''),
    v_status,
    CASE WHEN v_status = 'approved' THEN now() ELSE NULL END
  )
  RETURNING "id", "status", "visibility" INTO v_inserted;

  RETURN jsonb_build_object(
    'outcome', 'created',
    'submission_id', v_inserted."id",
    'status', v_inserted."status",
    'visibility', v_inserted."visibility",
    'http_status', 201
  );
END;
$$;--> statement-breakpoint
DO $$
BEGIN
  REVOKE ALL ON FUNCTION "public"."touch_profile_updated_at"() FROM PUBLIC;
  REVOKE ALL ON FUNCTION "public"."touch_submission_timestamps"() FROM PUBLIC;
  REVOKE ALL ON FUNCTION "public"."ingest_benchmark_submission"(uuid, jsonb, integer) FROM PUBLIC;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE "public"."user_profiles", "public"."benchmark_submissions" FROM anon;
    REVOKE ALL ON SEQUENCE "public"."user_profiles_id_seq", "public"."benchmark_submissions_id_seq" FROM anon;
    REVOKE ALL ON TABLE "public"."public_user_profiles", "public"."public_benchmark_submissions", "public"."public_community_aggregates" FROM anon;
    REVOKE ALL ON FUNCTION "public"."ingest_benchmark_submission"(uuid, jsonb, integer) FROM anon;
    GRANT SELECT ON TABLE "public"."public_user_profiles", "public"."public_benchmark_submissions", "public"."public_community_aggregates" TO anon;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "public"."user_profiles", "public"."benchmark_submissions" FROM authenticated;
    REVOKE ALL ON SEQUENCE "public"."user_profiles_id_seq", "public"."benchmark_submissions_id_seq" FROM authenticated;
    REVOKE ALL ON TABLE "public"."public_user_profiles", "public"."public_benchmark_submissions", "public"."public_community_aggregates" FROM authenticated;
    REVOKE ALL ON FUNCTION "public"."ingest_benchmark_submission"(uuid, jsonb, integer) FROM authenticated;
    GRANT SELECT ON TABLE "public"."public_user_profiles", "public"."public_benchmark_submissions", "public"."public_community_aggregates" TO authenticated;
    GRANT SELECT, UPDATE ("display_name", "bio") ON TABLE "public"."user_profiles" TO authenticated;
    GRANT SELECT, UPDATE ("visibility", "note") ON TABLE "public"."benchmark_submissions" TO authenticated;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION "public"."ingest_benchmark_submission"(uuid, jsonb, integer) TO service_role;
  END IF;

  IF to_regprocedure('auth.uid()') IS NOT NULL THEN
    EXECUTE 'CREATE POLICY "user_profiles_self_select" ON "public"."user_profiles" FOR SELECT TO authenticated USING (auth.uid() = "user_id")';
    EXECUTE 'CREATE POLICY "user_profiles_self_update" ON "public"."user_profiles" FOR UPDATE TO authenticated USING (auth.uid() = "user_id") WITH CHECK (auth.uid() = "user_id")';
    EXECUTE 'CREATE POLICY "benchmark_submissions_self_select" ON "public"."benchmark_submissions" FOR SELECT TO authenticated USING (auth.uid() = "user_id")';
    EXECUTE 'CREATE POLICY "benchmark_submissions_self_update" ON "public"."benchmark_submissions" FOR UPDATE TO authenticated USING (auth.uid() = "user_id") WITH CHECK (auth.uid() = "user_id")';

    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION "public"."withdraw_submission"(p_id bigint)
      RETURNS text
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, pg_catalog
      AS $body$
      DECLARE
        v_status text;
      BEGIN
        SELECT "status" INTO v_status
        FROM "public"."benchmark_submissions"
        WHERE "id" = p_id AND "user_id" = auth.uid()
        FOR UPDATE;

        IF NOT FOUND THEN
          RAISE EXCEPTION 'not_found_or_forbidden' USING ERRCODE = '42501';
        END IF;

        IF v_status = 'withdrawn' THEN
          RETURN 'withdrawn';
        END IF;

        IF v_status NOT IN ('pending', 'approved') THEN
          RAISE EXCEPTION 'invalid_transition' USING ERRCODE = '22023';
        END IF;

        UPDATE "public"."benchmark_submissions"
        SET "status" = 'withdrawn'
        WHERE "id" = p_id AND "user_id" = auth.uid();

        RETURN 'withdrawn';
      END;
      $body$;
    $fn$;

    REVOKE ALL ON FUNCTION "public"."withdraw_submission"(bigint) FROM PUBLIC;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      REVOKE ALL ON FUNCTION "public"."withdraw_submission"(bigint) FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      GRANT EXECUTE ON FUNCTION "public"."withdraw_submission"(bigint) TO authenticated;
    END IF;
  END IF;

  IF to_regclass('auth.users') IS NOT NULL THEN
    -- Cascade profile & submission deletion when a Supabase Auth user is deleted.
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'user_profiles_auth_user_fk'
    ) THEN
      ALTER TABLE "public"."user_profiles"
      ADD CONSTRAINT "user_profiles_auth_user_fk"
      FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade;
    END IF;
  END IF;

  IF to_regclass('auth.identities') IS NOT NULL THEN
    -- Derive GitHub identity exclusively from verified auth.identities (provider = 'github'),
    -- never from user-editable auth.users.raw_user_meta_data.
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION "public"."sync_profile_from_github_identity"(p_user_id uuid)
      RETURNS "public"."user_profiles"
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, auth, pg_catalog
      AS $body$
      DECLARE
        v_provider_id text;
        v_id_data jsonb;
        v_login text;
        v_name text;
        v_avatar text;
        v_row "public"."user_profiles";
      BEGIN
        SELECT
          COALESCE(NULLIF(i.provider_id, ''), NULLIF(i.identity_data->>'provider_id', ''), NULLIF(i.identity_data->>'sub', '')),
          COALESCE(i.identity_data, '{}'::jsonb)
        INTO v_provider_id, v_id_data
        FROM "auth"."identities" i
        WHERE i.user_id = p_user_id AND i.provider = 'github'
        ORDER BY i.created_at ASC
        LIMIT 1;

        IF NOT FOUND OR v_provider_id IS NULL THEN
          RAISE EXCEPTION 'github_identity_required' USING ERRCODE = '42501';
        END IF;

        v_login := COALESCE(
          NULLIF(v_id_data->>'user_name', ''),
          NULLIF(v_id_data->>'preferred_username', '')
        );
        IF v_login IS NULL THEN
          RAISE EXCEPTION 'github_login_missing' USING ERRCODE = '42501';
        END IF;

        v_name := COALESCE(NULLIF(v_id_data->>'full_name', ''), NULLIF(v_id_data->>'name', ''), v_login);
        v_avatar := COALESCE(v_id_data->>'avatar_url', '');

        INSERT INTO "public"."user_profiles" ("user_id", "github_id", "github_login", "display_name", "avatar_url")
        VALUES (p_user_id, v_provider_id, v_login, v_name, v_avatar)
        ON CONFLICT ("user_id") DO UPDATE SET
          "github_id" = EXCLUDED."github_id",
          "github_login" = EXCLUDED."github_login",
          "avatar_url" = CASE WHEN EXCLUDED."avatar_url" <> '' THEN EXCLUDED."avatar_url" ELSE "public"."user_profiles"."avatar_url" END,
          "display_name" = CASE WHEN "public"."user_profiles"."display_name" = '' THEN EXCLUDED."display_name" ELSE "public"."user_profiles"."display_name" END
        RETURNING * INTO v_row;

        RETURN v_row;
      END;
      $body$;
    $fn$;

    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION "public"."handle_github_identity_upsert"()
      RETURNS trigger
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, auth, pg_catalog
      AS $body$
      BEGIN
        IF NEW.provider = 'github' THEN
          PERFORM "public"."sync_profile_from_github_identity"(NEW.user_id);
        END IF;
        RETURN NEW;
      END;
      $body$;
    $fn$;

    DROP TRIGGER IF EXISTS "on_auth_identity_github_upsert" ON "auth"."identities";
    CREATE TRIGGER "on_auth_identity_github_upsert"
    AFTER INSERT OR UPDATE OF identity_data ON "auth"."identities"
    FOR EACH ROW EXECUTE FUNCTION "public"."handle_github_identity_upsert"();

    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION "public"."ensure_my_profile"()
      RETURNS "public"."user_profiles"
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public, auth, pg_catalog
      AS $body$
      DECLARE
        v_uid uuid := auth.uid();
      BEGIN
        IF v_uid IS NULL THEN
          RAISE EXCEPTION 'unauthenticated' USING ERRCODE = '42501';
        END IF;
        RETURN "public"."sync_profile_from_github_identity"(v_uid);
      END;
      $body$;
    $fn$;

    REVOKE ALL ON FUNCTION "public"."sync_profile_from_github_identity"(uuid) FROM PUBLIC;
    REVOKE ALL ON FUNCTION "public"."handle_github_identity_upsert"() FROM PUBLIC;
    REVOKE ALL ON FUNCTION "public"."ensure_my_profile"() FROM PUBLIC;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      REVOKE ALL ON FUNCTION "public"."sync_profile_from_github_identity"(uuid) FROM anon;
      REVOKE ALL ON FUNCTION "public"."handle_github_identity_upsert"() FROM anon;
      REVOKE ALL ON FUNCTION "public"."ensure_my_profile"() FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      REVOKE ALL ON FUNCTION "public"."sync_profile_from_github_identity"(uuid) FROM authenticated;
      REVOKE ALL ON FUNCTION "public"."handle_github_identity_upsert"() FROM authenticated;
      GRANT EXECUTE ON FUNCTION "public"."ensure_my_profile"() TO authenticated;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
      GRANT EXECUTE ON FUNCTION "public"."sync_profile_from_github_identity"(uuid) TO service_role;
    END IF;
  END IF;
END $$;
