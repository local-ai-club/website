import { describe, expect, it, vi } from "vitest";

import {
  DEFAULT_CATALOG_META_URL,
  fetchOfficialCatalogBrowser,
  fetchOfficialCatalogSha256,
  parseOfficialCatalogBundle,
  parseOfficialCatalogMeta,
  resolveCatalogMetaUrl,
} from "@/modules/community/official-catalog";
import { hashPublicContentPayload } from "@/modules/static/public-hash";

describe("parseOfficialCatalogBundle", () => {
  it("extracts official evidence with model metadata and sorts by pass_rate then speed", () => {
    const bundle = {
      catalog: {
        models: [
          {
            id: "bonsai-2.5",
            title: "Bonsai 2.5 27B",
            artifacts: [{ id: "model-bonsai-2.5-27b-pq2", quantization: "PTQ1_0" }],
          },
          {
            id: "qwen3-0.6b",
            title: "Qwen3 0.6B",
            artifacts: [{ id: "model-qwen3-0.6b-q8", quantization: "Q8_0" }],
          },
        ],
      },
      evidence: {
        "model-qwen3-0.6b-q8": [
          {
            engine: "llama-cpp",
            backends: ["metal"],
            suite: "zh-core",
            bundle_version: "3.1.0",
            scorer_version: "phase2.v3",
            speed_metric: "decode_tps",
            hardware_label: "Apple M4 16GB",
            passed: 60,
            total: 120,
            speed_tps: 120.5,
            measured_at: "2026-12-08T00:00:00Z",
          },
        ],
        "model-bonsai-2.5-27b-pq2": [
          {
            engine: "llama-cpp",
            backends: ["metal"],
            suite: "zh-core",
            bundle_version: "3.1.0",
            scorer_version: "phase2.v3",
            reasoning_mode: "on",
            speed_metric: "decode_tps",
            hardware_label: "Apple M5 Pro 64GB",
            passed: 79,
            total: 120,
            pass_rate: 0.6583,
            speed_tps: 27.62,
            measured_at: "2026-12-08T06:16:34Z",
          },
        ],
      },
    };

    const rows = parseOfficialCatalogBundle(bundle);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      artifact_id: "model-bonsai-2.5-27b-pq2",
      model_title: "Bonsai 2.5 27B",
      quantization: "PTQ1_0",
      reasoning_mode: "on",
      pass_rate: 0.6583,
    });
    expect(rows[1]).toMatchObject({
      artifact_id: "model-qwen3-0.6b-q8",
      model_title: "Qwen3 0.6B",
      quantization: "Q8_0",
      reasoning_mode: "off",
      pass_rate: 0.5,
    });
  });

  it("preserves missing metrics as null and handles malformed inputs safely", () => {
    expect(parseOfficialCatalogBundle(null)).toEqual([]);
    const rows = parseOfficialCatalogBundle({
      catalog: { models: [] },
      evidence: {
        "model-x": [
          {
            engine: "mlx-lm",
            backends: ["metal"],
            suite: "zh-svg-pelican",
            bundle_version: "1.0.0",
            hardware_label: "Apple M4 Max",
          },
        ],
      },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].speed_tps).toBeNull();
    expect(rows[0].pass_rate).toBeNull();
    expect(rows[0].passed).toBeNull();
  });

  it("extracts artifact title and quantization metadata even without official evidence", () => {
    const meta = parseOfficialCatalogMeta({
      catalog: {
        models: [
          {
            id: "smollm2-135m",
            title: "SmolLM2-135M",
            artifacts: [{ id: "model-smollm2-135m", quantization: "Q4_K_M" }],
          },
        ],
      },
      evidence: {},
    });
    expect(meta["model-smollm2-135m"]).toEqual({
      title: "SmolLM2-135M",
      quantization: "Q4_K_M",
    });
  });
});

describe("official catalog meta sha256 & browser live refresh", () => {
  it("resolves catalog-meta.json URL from bundle URL, explicit override, or disabled values", () => {
    expect(resolveCatalogMetaUrl("https://updates.guoxudong.io/catalog/v1/catalog.bundle.json", "")).toBe(
      DEFAULT_CATALOG_META_URL,
    );
    expect(resolveCatalogMetaUrl("https://cdn.example.com/v2/catalog.bundle.json", "")).toBe(
      "https://cdn.example.com/v2/catalog-meta.json",
    );
    expect(resolveCatalogMetaUrl("https://cdn.example.com/v2/catalog.bundle.json", "https://alt.example.com/meta.json")).toBe(
      "https://alt.example.com/meta.json",
    );
    expect(resolveCatalogMetaUrl("off", "")).toBeNull();
    expect(resolveCatalogMetaUrl("https://updates.guoxudong.io/catalog/v1/catalog.bundle.json", "disabled")).toBeNull();
  });

  it("extracts valid 64-hex sha256 from catalog-meta.json and returns null on malformed or failed responses", async () => {
    const validSha = "A".repeat(64);
    const okFetch = vi.fn(async () => new Response(JSON.stringify({ sha256: validSha }), { status: 200 }));
    await expect(
      fetchOfficialCatalogSha256({ metaUrl: DEFAULT_CATALOG_META_URL, fetchImpl: okFetch as unknown as typeof fetch }),
    ).resolves.toBe("a".repeat(64));

    const badShaFetch = vi.fn(async () => new Response(JSON.stringify({ sha256: "not-a-sha" }), { status: 200 }));
    await expect(
      fetchOfficialCatalogSha256({ metaUrl: DEFAULT_CATALOG_META_URL, fetchImpl: badShaFetch as unknown as typeof fetch }),
    ).resolves.toBeNull();

    const failFetch = vi.fn(async () => new Response("err", { status: 503 }));
    await expect(
      fetchOfficialCatalogSha256({ metaUrl: DEFAULT_CATALOG_META_URL, fetchImpl: failFetch as unknown as typeof fetch }),
    ).resolves.toBeNull();
  });

  it("changes public content fingerprint when officialCatalogSha256 changes", () => {
    const base = { tools: [], topics: [], posts: [], feedItems: [] };
    const hashA = hashPublicContentPayload({ ...base, officialCatalogSha256: "a".repeat(64) });
    const hashB = hashPublicContentPayload({ ...base, officialCatalogSha256: "b".repeat(64) });
    const hashNull = hashPublicContentPayload({ ...base, officialCatalogSha256: null });
    expect(hashA).not.toBe(hashB);
    expect(hashA).not.toBe(hashNull);
  });

  it("fetches R2 bundle as a CORS simple request and degrades gracefully on error or empty payload", async () => {
    const bundle = {
      catalog: {
        models: [
          {
            id: "qwen4",
            title: "Qwen4-35B-A3B",
            artifacts: [{ id: "model-qwen4-test", quantization: "Q4_K_M" }],
          },
        ],
      },
      evidence: {
        "model-qwen4-test": [
          {
            engine: "llama-cpp",
            backends: ["metal"],
            suite: "zh-core",
            reasoning_mode: "on",
            passed: 120,
            total: 120,
            speed_tps: 54.9,
            hardware_label: "Apple M5 Pro 64GB",
            measured_at: "2026-12-10T10:13:31Z",
          },
        ],
      },
    };
    const okFetch = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.mode).toBe("cors");
      expect(init?.credentials).toBe("omit");
      expect(init?.headers).toBeUndefined();
      return new Response(JSON.stringify(bundle), { status: 200 });
    });

    const fresh = await fetchOfficialCatalogBrowser({
      bundleUrl: "https://updates.guoxudong.io/catalog/v1/catalog.bundle.json",
      fetchImpl: okFetch as unknown as typeof fetch,
    });
    expect(fresh?.benchmarks).toHaveLength(1);
    expect(fresh?.benchmarks[0]?.passed).toBe(120);
    expect(fresh?.artifactMeta["model-qwen4-test"]?.title).toBe("Qwen4-35B-A3B");

    const corsErrorFetch = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(
      fetchOfficialCatalogBrowser({
        bundleUrl: "https://updates.guoxudong.io/catalog/v1/catalog.bundle.json",
        fetchImpl: corsErrorFetch as unknown as typeof fetch,
      }),
    ).resolves.toBeNull();

    const emptyFetch = vi.fn(async () => new Response(JSON.stringify({ catalog: { models: [] }, evidence: {} }), { status: 200 }));
    await expect(
      fetchOfficialCatalogBrowser({
        bundleUrl: "https://updates.guoxudong.io/catalog/v1/catalog.bundle.json",
        fetchImpl: emptyFetch as unknown as typeof fetch,
      }),
    ).resolves.toBeNull();
  });
});
