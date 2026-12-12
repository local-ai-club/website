"use client";

import { Box, Layers, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { generateDesktopGpuScene } from "@/modules/landing/cloud-geometry";
import { drawCloud, readCloudPalette } from "@/modules/landing/cloud-renderer";

export function VantageCloud() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [exploded, setExploded] = useState(false);
  const [paused, setPaused] = useState(false);
  const controls = useRef({ exploded: false, paused: false, redraw: () => {} });

  useEffect(() => {
    controls.current.exploded = exploded;
    controls.current.paused = paused;
    controls.current.redraw();
  }, [exploded, paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const scene = generateDesktopGpuScene();
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const state = controls.current;
    let palette = readCloudPalette(canvas);
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let elapsed = 0;
    let visible = true;
    let split = 0;
    let targetX = 0;
    let targetY = 0;
    let x = 0;
    let y = 0;

    const request = () => {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const tick = (now: number) => {
      frame = 0;
      if (!visible || document.hidden || !width || !height) return;
      const dt = Math.min(0.06, (now - last) / 1000);
      const running = !state.paused && !motion.matches;
      const goal = Number(state.exploded);
      if (running && dt < 1 / 32) {
        request();
        return;
      }
      last = now;
      if (running) elapsed += dt;
      const step = motion.matches ? 1 : 1 - Math.exp(-dt * 11);
      split += (goal - split) * step;
      if (Math.abs(goal - split) < 0.002) split = goal;
      x += (targetX - x) * step;
      y += (targetY - y) * step;
      drawCloud(ctx, scene, palette, {
        width,
        height,
        split,
        yaw: 0.63 + Math.sin(elapsed * 0.44) * 0.14 + x * 0.18,
        pitch: 0.31 + y * 0.11,
        scan: running ? (elapsed % 6) / 6 * height : -50,
      });
      if (running || split !== goal) request();
    };
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      request();
    };
    const move = (e: PointerEvent) => {
      if (motion.matches || state.paused || e.pointerType !== "mouse") return;
      targetX = 2 * e.offsetX / width - 1;
      targetY = 2 * e.offsetY / height - 1;
    };
    const reset = () => {
      targetX = targetY = 0;
      request();
    };
    const theme = new MutationObserver(() => {
      palette = readCloudPalette(canvas);
      request();
    });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      request();
    });
    const sizes = new ResizeObserver(resize);
    state.redraw = request;
    resize();
    sizes.observe(canvas);
    observer.observe(canvas);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerleave", reset);
    motion.addEventListener("change", reset);
    document.addEventListener("visibilitychange", request);
    return () => {
      cancelAnimationFrame(frame);
      state.redraw = () => {};
      theme.disconnect();
      observer.disconnect();
      sizes.disconnect();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", reset);
      motion.removeEventListener("change", reset);
      document.removeEventListener("visibilitychange", request);
    };
  }, []);

  return (
    <figure className="v-cloud-stage">
      <div className="v-cloud-viewport">
        <canvas
          ref={canvasRef}
          className="v-cloud-canvas"
          role="img"
          aria-label={`桌面主机${exploded ? "拆解" : "整机"}点云，标注处理器、内存和独立显卡`}
        />
      </div>
      <figcaption className="v-cloud-foot">
        <span className="v-cloud-caption"><span>3D</span> 主机结构</span>
        <div className="v-views" role="group" aria-label="主机视图">
          <button type="button" aria-pressed={!exploded} onClick={() => setExploded(false)}>
            <Box aria-hidden />整机
          </button>
          <button type="button" aria-pressed={exploded} onClick={() => setExploded(true)}>
            <Layers aria-hidden />拆解
          </button>
          <button
            type="button"
            className="v-motion-toggle"
            aria-label={paused ? "播放点云动画" : "暂停点云动画"}
            title={paused ? "播放点云动画" : "暂停点云动画"}
            onClick={() => setPaused(!paused)}
          >
            {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
          </button>
        </div>
      </figcaption>
    </figure>
  );
}
