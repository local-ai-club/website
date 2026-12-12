import { AdminApiError } from "@/modules/admin/client-api";
import type { TriageMeta } from "@/modules/admin/client-types";
import type { ActionState } from "@/modules/admin/schemas";

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return iso.slice(0, 10);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function extractTriage(raw: Record<string, unknown> | null | undefined): TriageMeta | null {
  if (!raw || typeof raw !== "object") return null;
  const triage = raw.triage;
  if (!triage || typeof triage !== "object") return null;
  return triage as TriageMeta;
}

export function extractMatchedTerms(raw: Record<string, unknown> | null | undefined): string[] {
  if (!raw || typeof raw !== "object") return [];
  const terms = raw.matchedTerms;
  return Array.isArray(terms) ? terms.filter((t): t is string => typeof t === "string") : [];
}

export function errorToActionState(err: unknown, fallback = "操作失败"): ActionState {
  if (err instanceof AdminApiError) {
    return {
      ok: false,
      error: err.message,
      fieldErrors: err.fieldErrors,
    };
  }
  return {
    ok: false,
    error: err instanceof Error ? err.message : fallback,
  };
}

export function okActionState(message: string): ActionState {
  return { ok: true, error: null, message };
}

export function formatDurationSeconds(startIso: string, endIso: string | null): string {
  if (!endIso) return "运行中";
  const ms = new Date(endIso).getTime() - new Date(startIso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "—";
  return `${(ms / 1000).toFixed(1)}s`;
}
