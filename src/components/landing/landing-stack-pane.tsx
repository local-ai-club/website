"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import type { HardwareSpecimen, HardwareSpecimenId } from "@/modules/landing/data";

export function StickyPane({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      el.style.setProperty("--pane-h", `${el.offsetHeight}px`);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="v-pane-sticky">
      {children}
    </div>
  );
}

export function StackIndex({ items }: { items: readonly Pick<HardwareSpecimen, "id" | "name" | "architecture">[] }) {
  const [active, setActive] = useState<HardwareSpecimenId | null>(null);

  useEffect(() => {
    const targets = items
      .map((item) => document.getElementById(`hw-${item.id}`))
      .filter((el): el is HTMLElement => el !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id.slice(3) as HardwareSpecimenId);
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  return (
    <ol className="v-stack-index" aria-label="三类桌面硬件形态">
      {items.map((item) => (
        <li key={item.id} className="v-stack-index__item">
          <a
            href={`#hw-${item.id}`}
            className="v-stack-index__link"
            aria-current={active === item.id ? "true" : undefined}
          >
            <span className="v-stack-index__name">{item.name}</span>
            <span className="v-stack-index__arch">{item.architecture}</span>
          </a>
        </li>
      ))}
    </ol>
  );
}
