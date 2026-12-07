import { describe, expect, it } from "vitest";

import { scoreEntry } from "@/modules/ingest/score";
import type { SourceRow } from "@/modules/ingest/types";

const makeSource = (overrides: Partial<SourceRow> = {}): SourceRow => ({
  id: 1,
  name: "测试来源",
  type: "rss",
  url: "https://example.com/rss",
  query: null,
  homeUrl: null,
  trust: "editorial",
  autoApprove: false,
  enabled: true,
  topicHints: [],
  minScore: null,
  note: null,
  lastFetchedAt: null,
  lastStatus: null,
  lastError: null,
  lastItemCount: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe("scoreEntry", () => {
  it("以 ~ 开头的词要求整词匹配，不会被别的单词包含", () => {
    expect(scoreEntry({ title: "Improving storage and drag-and-drop", excerpt: "" }, makeSource()).relevant).toBe(
      false,
    );
    expect(scoreEntry({ title: "An exploratory look at our roadmap", excerpt: "" }, makeSource()).relevant).toBe(
      false,
    );
    expect(scoreEntry({ title: "Retrieval with a RAG pipeline", excerpt: "" }, makeSource()).topics).toContain(
      "local-rag",
    );
  });

  it("官方版本发布的标题只有版本号时仍然相关", () => {
    const source = makeSource({ type: "github_releases", trust: "official" });
    const result = scoreEntry({ title: "ollama v0.12.3", excerpt: "Bug fixes." }, source);
    expect(result.relevant).toBe(true);
    const editorial = makeSource({ type: "rss", trust: "editorial" });
    expect(scoreEntry({ title: "v0.12.3", excerpt: "Bug fixes." }, editorial).relevant).toBe(false);
  });

  it("来源预设本身不能让内容变得相关", () => {
    const source = makeSource({ type: "rss", trust: "official", autoApprove: true, topicHints: ["local-rag"] });
    const result = scoreEntry({ title: "Depth Pro 2: metric monocular depth", excerpt: "" }, source);
    expect(result.relevant).toBe(false);
  });

  it("版本发布的专题只认来源预设，不受发布说明里的词影响", () => {
    const source = makeSource({
      type: "github_releases",
      trust: "official",
      topicHints: ["local-speech"],
    });
    const result = scoreEntry({ title: "v1.9.6", excerpt: "ggml, CUDA and FP8 kernels." }, source);
    expect(result.relevant).toBe(true);
    expect(result.topics).toEqual(["local-speech"]);
    expect(result.matchedTerms).toContain("ggml");
  });

  it("LoRA 和 diffusion 这类跨领域的词不单独决定专题", () => {
    expect(scoreEntry({ title: "BQ-LoRA: low-rank adapters", excerpt: "" }, makeSource()).topics).toEqual([]);
    expect(scoreEntry({ title: "Quantizing Diffusion LLMs", excerpt: "" }, makeSource()).topics).toEqual([
      "quantization-formats",
    ]);
  });

  it("避免 Llamasoft、Datasette sandbox 与泛 embedding 误命中，同时保留真实型号", () => {
    expect(scoreEntry({ title: "Porting Old Llamasoft Games to iOS", excerpt: "" }, makeSource()).relevant).toBe(false);
    expect(scoreEntry({ title: "Homomorphically Encrypted Llama3-8B", excerpt: "" }, makeSource()).relevant).toBe(true);
    expect(scoreEntry({ title: "Running Llama 3.1 locally", excerpt: "" }, makeSource()).relevant).toBe(true);
    expect(
      scoreEntry({ title: "Datasette Apps running in a sandbox against SQLite", excerpt: "" }, makeSource()).relevant,
    ).toBe(false);
    expect(
      scoreEntry({ title: "What Sentence Embeddings Know About Propositional Decomposition", excerpt: "" }, makeSource())
        .relevant,
    ).toBe(false);
    expect(
      scoreEntry({ title: "Local embedding model benchmark for RAG", excerpt: "" }, makeSource()).topics,
    ).toContain("local-rag");
    expect(
      scoreEntry(
        { title: "The little things that shipped in November", excerpt: "New Desktop experience (get started)" },
        makeSource({ topicHints: ["local-image-generation"] }),
      ).topics,
    ).toEqual(["local-image-generation"]);
  });
});
