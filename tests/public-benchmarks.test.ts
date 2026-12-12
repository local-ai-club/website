import { afterEach, expect, it, vi } from "vitest";

import {
  fetchMySubmissions,
  fetchPublicBenchmarks,
  fetchPublicBenchmarkSvgs,
  fetchPublicUserSubmissions,
} from "@/modules/community/client-api";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("keeps pelican submissions in the gallery and owner history, outside public benchmark rows and counts", async () => {
  const core = { id: 1, suite: "zh-core", speed_tps: 25 };
  const pelican = { id: 2, suite: "zh-svg-pelican", speed_tps: 30 };
  const artwork = { submission_id: pelican.id, suite: pelican.suite, case_id: "svg-pelican-01", svg: "<svg/>" };
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://supabase.example.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const filter = url.searchParams.get("suite");
    const source = url.pathname.endsWith("/public_benchmark_svgs") ? [artwork] : [core, pelican];
    const rows = source.filter(({ suite }) => filter !== `neq.${suite}`);
    return Response.json(rows, { headers: { "Content-Range": `0-${rows.length - 1}/${rows.length}` } });
  });

  expect(await fetchPublicBenchmarks()).toEqual({
    submissions: [core],
    submissionTotal: 1,
    aggregates: [core],
    aggregateTotal: 1,
  });
  expect(await fetchPublicUserSubmissions("alice")).toEqual([core]);
  expect(await fetchPublicBenchmarkSvgs(0, 23)).toEqual({ rows: [artwork], total: 1 });
  expect(await fetchMySubmissions()).toEqual([core, pelican]);
});
