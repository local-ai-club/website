"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

export function InlineConfirmButton({
  label,
  confirmLabel = "确认删除",
  warning,
  disabled = false,
  onConfirm,
}: {
  label: string;
  confirmLabel?: string;
  warning?: string;
  disabled?: boolean;
  onConfirm: () => Promise<void> | void;
}) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!armed) {
    return (
      <Button
        variant="danger"
        size="sm"
        disabled={disabled}
        onClick={() => setArmed(true)}
      >
        {label}
      </Button>
    );
  }

  return (
    <div className="space-y-3 border border-red/40 bg-red-tint p-3">
      {warning && <p className="text-xs leading-relaxed text-red">{warning}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="danger"
          size="sm"
          disabled={busy || disabled}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
            } finally {
              setBusy(false);
              setArmed(false);
            }
          }}
        >
          {busy ? "处理中..." : confirmLabel}
        </Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => setArmed(false)}>
          取消
        </Button>
      </div>
    </div>
  );
}
