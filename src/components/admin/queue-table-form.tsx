"use client";

import { useActionState, useRef, type ReactNode } from "react";

import { queueFormAction } from "@/app/admin/actions";
import { FormStatus } from "@/components/admin/form-status";
import { SelectAll } from "@/components/admin/select-all";
import { Button } from "@/components/ui/button";
import type { FeedItemStatus } from "@/modules/content/contracts";
import type { TriageVerdict } from "@/modules/ingest/triage-schema";

export function QueueTableForm({
  status,
  hasItems,
  recommendedCount,
  rejectedSuggestedCount,
  children,
}: {
  status: FeedItemStatus;
  hasItems: boolean;
  recommendedCount: number;
  rejectedSuggestedCount: number;
  children: ReactNode;
}) {
  const [state, action, pending] = useActionState(queueFormAction, null);
  const formRef = useRef<HTMLFormElement>(null);

  const selectByVerdict = (verdict: TriageVerdict) => {
    const form = formRef.current;
    if (!form) return;
    for (const box of form.querySelectorAll<HTMLInputElement>('input[name="ids"]')) {
      box.checked = box.dataset.triage === verdict;
    }
  };

  return (
    <form ref={formRef} action={action} className="mt-4">
      <FormStatus state={state} className="mb-3" />

      {status === "pending" && hasItems && (
        <div className="flex flex-wrap items-center gap-2.5 border-b border-rule py-3">
          <SelectAll />
          <span className="mr-1 text-sm text-ink-2">全选本页</span>
          {recommendedCount > 0 && (
            <Button type="button" size="sm" onClick={() => selectByVerdict("approve")}>
              勾选 AI 推荐（{recommendedCount}）
            </Button>
          )}
          {rejectedSuggestedCount > 0 && (
            <Button type="button" size="sm" variant="ghost" onClick={() => selectByVerdict("reject")}>
              勾选 AI 建议拒绝（{rejectedSuggestedCount}）
            </Button>
          )}
          <span aria-hidden className="hidden h-4 w-px bg-rule sm:inline-block" />
          <Button type="submit" name="bulk" value="approved_and_deploy" variant="solid" size="sm" disabled={pending}>
            通过并发布到线上
          </Button>
          <Button type="submit" name="bulk" value="approved" size="sm" disabled={pending}>
            仅批量通过
          </Button>
          <Button type="submit" name="bulk" value="rejected" variant="danger" size="sm" disabled={pending}>
            批量拒绝
          </Button>
        </div>
      )}

      {children}
    </form>
  );
}
