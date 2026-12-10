import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { Client } from "pg";
import { describe, expect, it } from "vitest";

import { communitySubmissionInputSchema } from "@/modules/community/contracts";

const USER_A = "11111111-1111-1111-1111-111111111111";
const USER_B = "22222222-2222-2222-2222-222222222222";

describe("community submission schema", () => {
  const validPayload = {
    schema_version: "community-submission.v1" as const,
    source_manifest_sha256: "a".repeat(64),
    artifact_id: "model-qwen3-8b-q4",
    engine: "llama-cpp",
    backend: "metal",
    suite: "zh-core",
    bundle_version: "3.1.0",
    scorer_version: "phase2.v3",
    reasoning_mode: "off" as const,
    speed_metric: "decode_tps" as const,
    speed_tps: 62.5,
    passed: 110,
    total: 120,
    pass_rate: 0.9167,
    peak_mem_bytes: 6_200_000_000,
    hardware_label: "Apple M4 Max 64GB",
    hardware_class: "apple-m4-max-64g",
  };

  it("accepts a valid community-submission.v1 payload and applies defaults", () => {
    const parsed = communitySubmissionInputSchema.parse(validPayload);
    expect(parsed.visibility).toBe("public");
    expect(parsed.binding_confidence).toBe("catalog_matched");
    expect(parsed.note).toBe("");
  });

  it("rejects invalid sha256, unknown reasoning mode, and oversized notes", () => {
    expect(
      communitySubmissionInputSchema.safeParse({ ...validPayload, source_manifest_sha256: "not-a-sha" }).success,
    ).toBe(false);
    expect(
      communitySubmissionInputSchema.safeParse({ ...validPayload, reasoning_mode: "auto" }).success,
    ).toBe(false);
    expect(
      communitySubmissionInputSchema.safeParse({ ...validPayload, note: "x".repeat(281) }).success,
    ).toBe(false);
  });
});

describe("0002_community_benchmarks migration & RLS enforcement", () => {
  it("applies cleanly on Postgres and enforces views, column grants, and withdraw RPC", async () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "website-community-rls-"));
    const port = 54529;
    const pg = new EmbeddedPostgres({
      databaseDir: dataDir,
      user: "postgres",
      password: "postgres",
      port,
      persistent: false,
    });

    await pg.initialise();
    await pg.start();
    const admin = new Client({ connectionString: `postgres://postgres:postgres@127.0.0.1:${port}/postgres` });
    await admin.connect();

    try {
      await admin.query(`
        CREATE ROLE anon NOLOGIN;
        CREATE ROLE authenticated NOLOGIN;
        CREATE SCHEMA auth;
        CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
          SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
        $$;
        GRANT USAGE ON SCHEMA auth TO anon, authenticated;
        GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated;
      `);

      const drizzleDir = path.resolve(process.cwd(), "drizzle");
      for (const file of [
        "0000_init.sql",
        "0001_harden_rls_constraints_and_indexes.sql",
        "0002_community_benchmarks.sql",
      ]) {
        const sqlText = fs.readFileSync(path.join(drizzleDir, file), "utf8");
        const statements = sqlText
          .split("--> statement-breakpoint")
          .map((s) => s.trim())
          .filter(Boolean);
        for (const stmt of statements) {
          await admin.query(stmt);
        }
      }

      await admin.query(`
        INSERT INTO public.user_profiles (user_id, github_id, github_login, display_name)
        VALUES
          ('${USER_A}', '1001', 'alice', 'Alice'),
          ('${USER_B}', '1002', 'bob', 'Bob');

        INSERT INTO public.benchmark_submissions
          (user_id, artifact_id, engine, backend, suite, bundle_version, scorer_version, reasoning_mode, speed_metric, speed_tps, pass_rate, hardware_label, hardware_class, source_manifest_sha256, payload, visibility, status)
        VALUES
          ('${USER_A}', 'qwen3-8b', 'llama-cpp', 'metal', 'zh-core', '3.1.0', 'phase2.v3', 'off', 'decode_tps', 62.5, 0.91, 'M4 Max', 'm4-max', '${"a".repeat(64)}', '{"v":1}', 'anonymous', 'approved'),
          ('${USER_A}', 'qwen3-8b', 'llama-cpp', 'metal', 'zh-core', '3.1.0', 'phase2.v3', 'off', 'decode_tps', 64.5, 0.92, 'M4 Max', 'm4-max', '${"b".repeat(64)}', '{"v":1}', 'public', 'approved'),
          ('${USER_A}', 'qwen3-8b', 'llama-cpp', 'metal', 'zh-core', '3.1.0', 'phase2.v3', 'on',  'decode_tps', 58.0, 0.95, 'M4 Max', 'm4-max', '${"c".repeat(64)}', '{"v":1}', 'public', 'pending'),
          ('${USER_B}', 'qwen3-8b', 'llama-cpp', 'metal', 'zh-core', '3.1.0', 'phase2.v3', 'off', 'decode_tps', 60.0, 0.90, 'M4 Max', 'm4-max', '${"d".repeat(64)}', '{"v":1}', 'public', 'approved');
      `);

      const runAs = async <T>(role: "anon" | "authenticated", uid: string | null, fn: (c: Client) => Promise<T>): Promise<T> => {
        await admin.query("BEGIN");
        try {
          await admin.query(`SET LOCAL ROLE ${role}`);
          await admin.query(`SELECT set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ""]);
          const res = await fn(admin);
          await admin.query("COMMIT");
          return res;
        } catch (err) {
          await admin.query("ROLLBACK");
          throw err;
        }
      };

      // anon cannot touch base table
      await expect(runAs("anon", null, (c) => c.query("SELECT * FROM public.benchmark_submissions"))).rejects.toThrow(/permission denied/);

      // anon reads public view with anonymous masked and sensitive cols absent
      const pub = await runAs("anon", null, (c) => c.query("SELECT * FROM public.public_benchmark_submissions ORDER BY id"));
      expect(pub.rows).toHaveLength(3);
      const colNames = pub.fields.map((f) => f.name);
      expect(colNames).not.toContain("user_id");
      expect(colNames).not.toContain("payload");
      expect(colNames).not.toContain("note");
      expect(pub.rows[0].submitter_login).toBeNull();
      expect(pub.rows[1].submitter_login).toBe("alice");

      // aggregate view deduplicates contributors inside DB
      const agg = await runAs("anon", null, (c) => c.query("SELECT * FROM public.public_community_aggregates"));
      expect(agg.rows).toHaveLength(1);
      expect(agg.rows[0].sample_count).toBe(3);
      expect(agg.rows[0].contributor_count).toBe(2);

      // user cannot self-approve, tamper speed, or direct insert
      await expect(
        runAs("authenticated", USER_A, (c) => c.query("UPDATE public.benchmark_submissions SET status = 'approved' WHERE id = 3")),
      ).rejects.toThrow(/permission denied/);
      await expect(
        runAs("authenticated", USER_A, (c) => c.query("UPDATE public.benchmark_submissions SET speed_tps = 999 WHERE id = 2")),
      ).rejects.toThrow(/permission denied/);

      // user can update own visibility & note, and trigger populates note_updated_at
      await runAs("authenticated", USER_A, (c) =>
        c.query("UPDATE public.benchmark_submissions SET visibility = 'anonymous', note = 'AC mode' WHERE id = 2"),
      );
      const afterEdit = await runAs("authenticated", USER_A, (c) =>
        c.query("SELECT visibility, note, note_updated_at FROM public.benchmark_submissions WHERE id = 2"),
      );
      expect(afterEdit.rows[0].visibility).toBe("anonymous");
      expect(afterEdit.rows[0].note).toBe("AC mode");
      expect(afterEdit.rows[0].note_updated_at).not.toBeNull();

      // cross-user withdraw blocked; self withdraw idempotent & immediately unlists
      await expect(runAs("authenticated", USER_B, (c) => c.query("SELECT public.withdraw_submission(2)"))).rejects.toThrow(/not_found_or_forbidden/);
      const w1 = await runAs("authenticated", USER_A, (c) => c.query("SELECT public.withdraw_submission(2) AS s"));
      const w2 = await runAs("authenticated", USER_A, (c) => c.query("SELECT public.withdraw_submission(2) AS s"));
      expect(w1.rows[0].s).toBe("withdrawn");
      expect(w2.rows[0].s).toBe("withdrawn");

      const pubAfter = await runAs("anon", null, (c) => c.query("SELECT id FROM public.public_benchmark_submissions"));
      expect(pubAfter.rows).toHaveLength(2);
    } finally {
      await admin.end();
      await pg.stop();
      fs.rmSync(dataDir, { recursive: true, force: true });
    }
  }, 30_000);
});
