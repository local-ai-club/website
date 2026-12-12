DO $$
BEGIN
  IF to_regprocedure('auth.uid()') IS NOT NULL AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE OR REPLACE FUNCTION "public"."delete_withdrawn_submission"(p_id bigint)
    RETURNS boolean
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = pg_catalog
    AS $body$
    BEGIN
      DELETE FROM "public"."benchmark_submissions"
      WHERE "id" = p_id AND "user_id" = auth.uid() AND "status" = 'withdrawn';

      RETURN FOUND;
    END;
    $body$;

    REVOKE ALL ON FUNCTION "public"."delete_withdrawn_submission"(bigint) FROM PUBLIC;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      REVOKE ALL ON FUNCTION "public"."delete_withdrawn_submission"(bigint) FROM anon;
    END IF;
    GRANT EXECUTE ON FUNCTION "public"."delete_withdrawn_submission"(bigint) TO authenticated;
  END IF;
END $$;
