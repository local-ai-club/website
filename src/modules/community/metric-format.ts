const GIB = 1024 ** 3;
const MIB = 1024 ** 2;

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return "—";
  if (bytes >= GIB) return `${(bytes / GIB).toFixed(1)} GB`;
  return `${Math.round(bytes / MIB)} MB`;
}

export function formatLatency(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatContext(tokens: number | null | undefined): string | null {
  if (!tokens) return null;
  return tokens >= 1024 && tokens % 1024 === 0 ? `${tokens / 1024}K ctx` : `${tokens} ctx`;
}

export function formatResourceSummary(metrics: {
  peak_mem_bytes?: number | null;
  peak_gpu_mem_bytes?: number | null;
}): string {
  const parts = [];
  if (metrics.peak_mem_bytes != null) parts.push(`内存 ${formatBytes(metrics.peak_mem_bytes)}`);
  if (metrics.peak_gpu_mem_bytes != null) parts.push(`显存 ${formatBytes(metrics.peak_gpu_mem_bytes)}`);
  return parts.join(" · ") || "—";
}
