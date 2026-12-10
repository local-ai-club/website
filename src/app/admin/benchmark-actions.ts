"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { benchmarkSubmissions, getDatabase, userProfiles } from "@/db";
import { requireAdmin } from "@/modules/admin-auth/session";
import { USER_TRUST_LEVELS, type UserTrustLevel } from "@/modules/community/contracts";

function parseId(value: FormDataEntryValue | null): number | null {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export async function approveBenchmarkSubmissionAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = parseId(formData.get("id"));
  if (id === null) return;

  const db = getDatabase();
  const now = new Date();
  await db
    .update(benchmarkSubmissions)
    .set({
      status: "approved",
      rejectReason: null,
      reviewedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(benchmarkSubmissions.id, id),
        inArray(benchmarkSubmissions.status, ["pending", "rejected"]),
      ),
    );

  revalidatePath("/admin/benchmarks");
}

export async function rejectBenchmarkSubmissionAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = parseId(formData.get("id"));
  if (id === null) return;

  const rawReason = formData.get("reason");
  const reason = typeof rawReason === "string" ? rawReason.trim().slice(0, 280) : "";

  const db = getDatabase();
  const now = new Date();
  await db
    .update(benchmarkSubmissions)
    .set({
      status: "rejected",
      rejectReason: reason || "未通过核实",
      reviewedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(benchmarkSubmissions.id, id),
        inArray(benchmarkSubmissions.status, ["pending", "approved"]),
      ),
    );

  revalidatePath("/admin/benchmarks");
}

export async function setUserTrustLevelAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const rawUserId = formData.get("userId");
  const rawLevel = formData.get("trustLevel");
  if (typeof rawUserId !== "string" || !rawUserId.trim()) return;
  if (typeof rawLevel !== "string" || !USER_TRUST_LEVELS.includes(rawLevel as UserTrustLevel)) return;

  const db = getDatabase();
  await db
    .update(userProfiles)
    .set({
      trustLevel: rawLevel as UserTrustLevel,
      updatedAt: new Date(),
    })
    .where(eq(userProfiles.userId, rawUserId.trim()));

  revalidatePath("/admin/benchmarks");
}
