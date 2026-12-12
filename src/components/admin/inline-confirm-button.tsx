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
  const [error, setError] = useState<string | null>(null);

  if (!armed) {
    return (
      <Button
        variant="danger"
        size="sm"
        disabled={disabled}
        onClick={() => {
          setError(null);
          setArmed(true);
        }}
      >
        {label}
      </Button>
    );
  }

  return (
    <div className="space-y-3 border border-red/40 bg-red-tint p-3">
      {warning && <p className="text-xs leading-relaxed text-red">{warning}</p>}
      {error && (
        <p role="alert" className="border border-red/40 bg-paper px-2.5 py-1.5 text-xs text-red">
          操作失败：{error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="danger"
          size="sm"
          disabled={busy || disabled}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await onConfirm();
              setArmed(false);
            } catch (err) {
              setError(err instanceof Error ? err.message : "请求失败，请重试。");
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "处理中..." : confirmLabel}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => {
            setError(null);
            setArmed(false);
          }}
        >
          取消
        </Button>
      </div>
    </div>
  );
}
