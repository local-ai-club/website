"use client";

import { useEffect, useMemo, useState } from "react";

import { isSupabaseBrowserConfigured } from "@/lib/supabase-browser";
import { fetchPublicBenchmarks, type PublicBenchmarksResult } from "@/modules/community/client-api";
import {
  fetchOfficialCatalogBrowser,
  type CatalogArtifactMeta,
  type OfficialBenchmarkEntry,
  type OfficialCatalogData,
} from "@/modules/community/official-catalog";

export type CommunityStatus = "unconfigured" | "loading" | "error" | "ready";

const EMPTY_COMMUNITY: PublicBenchmarksResult = {
  aggregates: [],
  submissions: [],
  aggregateTotal: 0,
  submissionTotal: 0,
};

export function useBenchmarkData(
  initialOfficial: OfficialBenchmarkEntry[],
  initialMeta: Record<string, CatalogArtifactMeta>,
) {
  const configured = isSupabaseBrowserConfigured();
  const [refreshedCatalog, setRefreshedCatalog] = useState<OfficialCatalogData | null>(null);
  const [community, setCommunity] = useState<PublicBenchmarksResult>(EMPTY_COMMUNITY);
  const [status, setStatus] = useState<CommunityStatus>(configured ? "loading" : "unconfigured");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchOfficialCatalogBrowser().then((fresh) => {
      if (active && fresh) setRefreshedCatalog(fresh);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!configured) return;
    let active = true;
    void fetchPublicBenchmarks()
      .then((res) => {
        if (!active) return;
        setCommunity(res);
        setStatus("ready");
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "加载社区实测数据失败");
        setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [configured]);

  const official = refreshedCatalog?.benchmarks ?? initialOfficial;
  const baseMeta = refreshedCatalog?.artifactMeta ?? initialMeta;

  const artifactMeta = useMemo(() => {
    const map: Record<string, CatalogArtifactMeta> = { ...baseMeta };
    for (const row of official) {
      if (row.artifact_id && !map[row.artifact_id]) {
        map[row.artifact_id] = {
          title: row.model_title || row.artifact_id,
          quantization: row.quantization || "",
          model_publisher: row.model_publisher || "",
          artifact_publisher: row.artifact_publisher || "",
          sources: row.sources ?? [],
        };
      }
    }
    return map;
  }, [baseMeta, official]);

  return { official, artifactMeta, community, status, error };
}
