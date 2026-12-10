"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useMounted } from "@/lib/mounted";
import { getSupabaseBrowserClient, isSupabaseBrowserConfigured } from "@/lib/supabase-browser";
import { signInWithGitHub } from "@/modules/community/client-api";

export function AuthNavControl() {
  const mounted = useMounted();
  const [login, setLogin] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!mounted) return;
    const client = getSupabaseBrowserClient();
    if (!client) return;

    let active = true;
    const readLogin = (meta: Record<string, unknown> | undefined) => {
      const name = (meta?.user_name || meta?.preferred_username || meta?.name) as string | undefined;
      return name?.trim() || "我的空间";
    };

    void client.auth.getSession().then(({ data }) => {
      if (!active) return;
      setLogin(data.session ? readLogin(data.session.user.user_metadata) : null);
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setLogin(session ? readLogin(session.user.user_metadata) : null);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [mounted]);

  if (!mounted || !isSupabaseBrowserConfigured()) {
    return null;
  }

  if (login) {
    return (
      <Link
        href="/me"
        className="inline-flex h-8 items-center border border-rule px-2.5 font-mono text-xs leading-none tracking-[0.06em] text-ink no-underline transition-colors hover:border-ink hover:bg-seal-tint hover:text-seal"
      >
        @{login}
      </Link>
    );
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void signInWithGitHub("/me").catch(() => setBusy(false));
      }}
      className="inline-flex h-8 cursor-pointer items-center border border-rule bg-transparent px-2.5 font-mono text-xs leading-none tracking-[0.06em] text-ink transition-colors hover:border-ink hover:bg-ink hover:text-paper disabled:opacity-50"
    >
      {busy ? "跳转中..." : "GitHub 登录"}
    </button>
  );
}
