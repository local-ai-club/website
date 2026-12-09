import { Fragment } from "react";

import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

export interface BrandLogoProps {
  size?: number;
  className?: string;
}

export interface BrandWordmarkProps {
  name?: string;
  className?: string;
}

export function BrandWordmark({ name = SITE.name, className }: BrandWordmarkProps) {
  const parts = name.trim().split(/\s+/);
  const accentIndex = parts.findIndex((part) => part.toUpperCase() === "AI");

  return (
    <span
      className={cn(
        "font-brand leading-none font-semibold tracking-[0.08em] uppercase [word-spacing:0.06em]",
        className,
      )}
    >
      {parts.map((part, index) => {
        const isAccent = index === accentIndex;
        const isTail = accentIndex !== -1 && index > accentIndex;
        return (
          <Fragment key={`${part}-${index}`}>
            {index > 0 ? " " : null}
            <span
              className={cn(
                isAccent && "text-seal",
                isTail &&
                  "font-medium text-ink-2 transition-colors duration-150 group-hover/brand:text-ink",
              )}
            >
              {part}
            </span>
          </Fragment>
        );
      })}
    </span>
  );
}

export function BrandLogo({ size = 28, className }: BrandLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Outer segmented isometric hexagon (4 architectural bracket bars) */}
      <g
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      >
        <path d="M 12.2 16.0 L 28.2 6.8" />
        <path d="M 35.8 6.8 L 51.8 16.0" />
        <path d="M 8.2 22.8 L 8.2 45.7 L 28.2 57.2" />
        <path d="M 55.8 22.8 L 55.8 45.7 L 35.8 57.2" />
      </g>

      {/* Center isometric local compute node: flat architectural planes, zero glossy gradients */}
      <path
        d="M 16.2 34.0 L 16.2 41.2 Q 16.2 42.8 17.6 43.6 L 30.4 51.0 Q 32.0 51.9 33.6 51.0 L 46.4 43.6 Q 47.8 42.8 47.8 41.2 L 47.8 34.0 L 32.0 43.0 Z"
        fill="currentColor"
        fillOpacity="0.11"
      />
      <path
        d="M 32.0 43.0 L 47.8 34.0 L 47.8 41.2 Q 47.8 42.8 46.4 43.6 L 33.6 51.0 Q 32.0 51.9 32.0 51.4 Z"
        fill="currentColor"
        fillOpacity="0.09"
      />
      <path
        d="M 16.2 34.0 L 16.2 41.2 Q 16.2 42.8 17.6 43.6 L 30.4 51.0 Q 32.0 51.9 33.6 51.0 L 46.4 43.6 Q 47.8 42.8 47.8 41.2 L 47.8 34.0"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />

      {/* Top deck & recessed center well */}
      <path
        d="M 30.4 24.8 Q 32.0 23.9 33.6 24.8 L 46.4 32.2 Q 48.0 33.1 46.4 34.0 L 33.6 41.4 Q 32.0 42.3 30.4 41.4 L 17.6 34.0 Q 16.0 33.1 17.6 32.2 Z"
        fill="var(--paper)"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M 32.0 27.7 L 41.6 33.2 L 32.0 38.7 L 22.4 33.2 Z"
        fill="currentColor"
        fillOpacity="0.13"
      />

      {/* Status indicator LED on front-right chassis face */}
      <circle cx="39.4" cy="44.3" r="1.45" fill="var(--seal)" />

      {/* 5 symmetrical vertical AI signal bars in site accent (--seal) */}
      <g fill="var(--seal)">
        <rect x="22.4" y="24.2" width="2.5" height="9.2" rx="1.2" />
        <rect x="26.6" y="19.4" width="2.5" height="15.8" rx="1.2" />
        <rect x="30.75" y="14.2" width="2.5" height="22.8" rx="1.2" />
        <rect x="34.9" y="19.4" width="2.5" height="15.8" rx="1.2" />
        <rect x="39.1" y="24.2" width="2.5" height="9.2" rx="1.2" />
      </g>
    </svg>
  );
}
