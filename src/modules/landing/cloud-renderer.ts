import type { CloudPoint, DesktopGpuScene } from "./cloud-geometry";

type Vector = [number, number, number];
type Pixel = [number, number];

export function readCloudPalette(stage: HTMLElement) {
  const style = getComputedStyle(stage);
  const token = (name: string) => style.getPropertyValue(name).trim();
  return {
    ink: token("--ink"),
    seal: token("--seal"),
    paper: token("--paper"),
    muted: token("--ink-2"),
    mono: token("--font-mono"),
  };
}

interface View {
  width: number;
  height: number;
  yaw: number;
  pitch: number;
  split: number;
  scan: number;
}

export function drawCloud(
  ctx: CanvasRenderingContext2D,
  scene: DesktopGpuScene,
  palette: ReturnType<typeof readCloudPalette>,
  { width, height, yaw, pitch, split, scan }: View,
) {
  const compact = width < 480;
  const scale = Math.min(width * (compact ? 0.365 : 0.34), height * 0.355) * (1 - 0.16 * split);
  const cx = width * (0.5 + split * 0.04);
  const cy = height * (0.49 + split * 0.04);
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosX = Math.cos(pitch);
  const sinX = Math.sin(pitch);
  function project(x: number, y: number, z: number): Pixel {
    const depth = x * sinY + z * cosY;
    const unit = scale / (1 - (depth * cosX + y * sinX) / 12);
    return [cx + (x * cosY - z * sinY) * unit, cy - (y * cosX - depth * sinX) * unit];
  }

  function path(points: Pixel[], color: string, alpha: number, weight = 1) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.globalAlpha = alpha;
    ctx.stroke();
  }

  const frame = (y: number, dx: number, dz: number) =>
    [project(-dx, y, -dz), project(dx, y, -dz), project(dx, y, dz), project(-dx, y, dz)];
  const { ink, seal, paper, muted, mono } = palette;
  ctx.clearRect(0, 0, width, height);

  const ghost = 1 - split * 0.69;
  const top = frame(0.94, 0.88, 0.43);
  const bottom = frame(-0.94, 0.88, 0.43);
  path([...top, top[0]], ink, 0.64 * ghost);
  path([...bottom, bottom[0]], ink, 0.64 * ghost);
  for (let i = 0; i < 4; i++) path([top[i], bottom[i]], ink, 0.56 * ghost);
  for (const y of [0.52, 0.07, -0.38]) {
    for (const radius of [0.055, 0.2, 0.216]) {
      const ring = Array.from({ length: 65 }, (_, i) => {
        const a = Math.PI * i / 32;
        return project(0.84, y + radius * Math.cos(a), radius * Math.sin(a));
      });
      path(ring, ink, 0.52 * ghost, 0.85);
    }
  }

  function drawPoints(points: CloudPoint[], offset: Vector, color: string, opacity: number) {
    ctx.fillStyle = color;
    const [dx, dy, dz] = offset;
    const size = Math.min(1.06, Math.max(0.6, scale / 185));
    for (const p of points) {
      const [x, y] = project(p.x + dx, p.y + dy, p.z + dz);
      const k = Math.max(0, 1 - Math.abs(y - scan) / 24);
      const r = p.size * size * (1 + k * 0.45);
      ctx.globalAlpha = Math.min(1, (0.1 + p.heightNorm * 0.8 + k * 0.34) * opacity);
      ctx.fillRect(x - r / 2, y - r / 2, r, r);
    }
  }

  const cpu: Vector = [-0.18 * split, 0.55 * split, 0.86 * split];
  const ram: Vector = [0.42 * split, 0.64 * split, 0];
  const gpu: Vector = [0, -0.1 * split, 1.08 * split];
  drawPoints(scene.chassis, [0, 0, 0], ink, ghost * 0.79);
  drawPoints(scene.cooler, cpu, ink, 0.85);
  drawPoints(scene.memory, ram, ink, 0.86);
  drawPoints(scene.gpu, gpu, seal, 1.17);

  if (scan > 0 && scan < height) {
    const intensity = Math.min(scan / 70, (height - scan) / 70, 1);
    path([[width * 0.12, scan], [width * 0.88, scan]], seal, intensity * 0.25);
    path([[width * 0.12, scan], [width * 0.16, scan]], seal, intensity, 2);
    path([[width * 0.84, scan], [width * 0.88, scan]], seal, intensity, 2);
  }

  function annotate(anchor: Vector, offset: Vector, text: string, row: number, right: boolean) {
    const [ax, ay, az] = anchor;
    const [x, y] = project(ax + offset[0], ay + offset[1], az + offset[2]);
    if (split > 0) {
      ctx.setLineDash([3, 4]);
      path([project(...anchor), [x, y]], seal, 0.65 * split);
      ctx.setLineDash([]);
    }
    const pad = compact ? 8 : 18;
    const tx = right ? width - pad : pad;
    const ty = height * row;
    const color = text === "GPU" ? seal : muted;
    const dir = right ? 1 : -1;
    const elbow = x + dir * Math.min(Math.abs(ty - y), Math.abs(tx - x) * 0.56);
    path([[x, y], [elbow, ty], [tx, ty]], color, 0.72);
    ctx.globalAlpha = 1;
    ctx.fillStyle = paper;
    ctx.fillRect(x - 4, y - 4, 8, 8);
    ctx.fillStyle = color;
    ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
    ctx.font = `500 ${compact ? 11 : 13}px ${mono}`;
    ctx.textAlign = right ? "right" : "left";
    ctx.fillText(text, tx, ty - 7);
  }
  annotate([-0.27, 0.47, 0.14], cpu, "CPU", 0.22, false);
  annotate([0.24, 0.55, -0.17], ram, "RAM", 0.17, true);
  annotate([0.32, -0.07, 0.29], gpu, "GPU", 0.68, true);
}
