import { describe, expect, it } from "vitest";

import {
  isExcludedLeaderboardArtifact,
  parseOfficialCatalogBundle,
} from "@/modules/community/official-catalog";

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

  it("excludes test-only SmolLM2-135M artifacts from leaderboard data", () => {
    expect(isExcludedLeaderboardArtifact("model-smollm2-135m")).toBe(true);
    expect(isExcludedLeaderboardArtifact("MODEL-SMOLLM2-135M")).toBe(true);
    expect(isExcludedLeaderboardArtifact("model-qwen3-0.6b-q8")).toBe(false);

    const rows = parseOfficialCatalogBundle({
      catalog: {
        models: [
          {
            id: "smollm2-135m",
            title: "SmolLM2-135M",
            artifacts: [{ id: "model-smollm2-135m", quantization: "Q4_K_M" }],
          },
        ],
      },
      evidence: {
        "model-smollm2-135m": [
          {
            engine: "llama-cpp",
            backends: ["metal"],
            suite: "zh-core",
            bundle_version: "3.1.0",
            hardware_label: "Apple M5 Pro 64GB",
            passed: 0,
            total: 120,
            speed_tps: 451.6,
          },
        ],
      },
    });
    expect(rows).toEqual([]);
  });
});
