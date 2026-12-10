"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { asRoute } from "@/lib/routes";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

function AuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthError = searchParams.get("error_description") || searchParams.get("error");
  const configured = Boolean(getSupabaseBrowserClient());
  const [exchangeError, setExchangeError] = useState<string | null>(null);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client || oauthError) {
      return;
    }

    const nextRaw = searchParams.get("next") || "/me";
    let safeNext = "/me";
    try {
      const parsed = new URL(nextRaw, window.location.origin);
      const candidate = `${parsed.pathname}${parsed.search}${parsed.hash}`;
      const reparsed = new URL(candidate, window.location.origin);
      if (
        parsed.origin === window.location.origin &&
        reparsed.origin === window.location.origin &&
        parsed.pathname.startsWith("/") &&
        !parsed.pathname.startsWith("//") &&
        !parsed.pathname.includes("\\")
      ) {
        safeNext = candidate;
      }
    } catch {
      safeNext = "/me";
    }
    const code = searchParams.get("code");

    let cancelled = false;
    const finish = async () => {
      try {
        if (code) {
          const { error: exchangeErr } = await client.auth.exchangeCodeForSession(code);
          if (exchangeErr) {
            const { data } = await client.auth.getSession();
            if (!data.session) throw exchangeErr;
          }
        }
        await client.rpc("ensure_my_profile").then(() => undefined, () => undefined);
        if (!cancelled) {
          router.replace(asRoute(safeNext));
        }
      } catch (err) {
        if (!cancelled) {
          setExchangeError(err instanceof Error ? err.message : "登录状态交换失败，请重试。");
        }
      }
    };

    void finish();
    return () => {
      cancelled = true;
    };
  }, [router, searchParams, oauthError]);

  const error = !configured
    ? "未配置 Supabase 连接。"
    : oauthError
      ? `GitHub 登录失败：${oauthError}`
      : exchangeError;

  if (error) {
    return (
      <div className="border border-red bg-red-tint p-6">
        <p className="font-mono text-xs tracking-[0.08em] text-red uppercase">AUTH ERROR</p>
        <p className="mt-2 text-sm text-ink">{error}</p>
        <div className="mt-4 flex gap-3">
          <Link
            href="/me"
            className="inline-flex h-10 items-center border border-ink bg-ink px-4 text-sm text-paper no-underline transition-colors hover:bg-transparent hover:text-ink"
          >
            返回我的空间
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="border border-rule p-6">
      <p className="font-mono text-xs tracking-[0.08em] text-ink-3 uppercase">AUTHENTICATING</p>
      <p className="mt-2 text-sm text-ink-2">正在完成 GitHub 登录并同步用户空间...</p>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <section className="page-container py-12 lg:py-16">
      <Suspense
        fallback={
          <div className="border border-rule p-6">
            <p className="font-mono text-xs tracking-[0.08em] text-ink-3 uppercase">AUTHENTICATING</p>
            <p className="mt-2 text-sm text-ink-2">正在验证登录状态...</p>
          </div>
        }
      >
        <AuthCallbackInner />
      </Suspense>
    </section>
  );
}
