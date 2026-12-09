import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";

import { LoginForm } from "@/components/admin/login-form";
import { BrandLogo, BrandWordmark } from "@/components/ui/brand-logo";
import { getCurrentAdminId } from "@/modules/admin-auth/session";

export const metadata: Metadata = { title: "登录", robots: { index: false, follow: false } };

function safeNext(value: string | string[] | undefined): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "string" && candidate.startsWith("/admin") && !candidate.startsWith("//") ? candidate : "";
}

async function LoginGate({ searchParams }: Pick<PageProps<"/admin/login">, "searchParams">) {
  if ((await getCurrentAdminId()) !== null) redirect("/admin");
  return <LoginForm next={safeNext((await searchParams).next)} />;
}

export default function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-rule-strong bg-bar text-bar-fg">
        <div className="page-container flex h-[72px] items-center gap-x-5">
          <Link
            href="/"
            className="group/brand inline-flex items-center gap-2 text-[1.0625rem] leading-none whitespace-nowrap text-ink no-underline"
          >
            <BrandLogo size={24} className="shrink-0" />
            <BrandWordmark />
          </Link>
          <span className="font-mono text-xs leading-none tracking-[0.16em] text-ink-3 uppercase">管理后台</span>
        </div>
      </header>

      <main className="page-container w-full flex-1">
        <div className="mx-auto max-w-[26rem] py-16 lg:py-24">
          <h1 className="font-display text-[32px] leading-[1.15] tracking-[-0.02em]">登录管理后台</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
            后台用来审核抓取到的内容、维护工具目录和专题、管理抓取来源。
          </p>
          <div className="mt-8 border-t border-rule-strong pt-8">
            <Suspense fallback={null}>
              <LoginGate searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
      </main>
    </>
  );
}
