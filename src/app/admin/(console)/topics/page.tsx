import { Suspense } from "react";
import type { Metadata } from "next";

import { TopicsView } from "@/components/admin/views/topics-view";

export const metadata: Metadata = { title: "技术专题" };

export default function AdminTopicsPage() {
  return (
    <Suspense fallback={<div className="border border-rule p-6 font-mono text-xs text-ink-3">加载专题列表...</div>}>
      <TopicsView />
    </Suspense>
  );
}
