import Link from "next/link";

import {
  HardwareEffectPlate,
  type PartialFilterSettings,
} from "@/components/landing/hardware-effect-plate";
import { StackIndex, StickyPane } from "@/components/landing/landing-stack-pane";
import { asRoute } from "@/lib/routes";
import {
  HARDWARE_SPECIMENS,
  MEMORY_PRINCIPLES,
  type HardwareSpecimenId,
} from "@/modules/landing/data";

const PLATE_PRESETS: Record<
  HardwareSpecimenId,
  { light: PartialFilterSettings; dark: PartialFilterSettings }
> = {
  "unified-desktop": {
    light: { mask: 26, strength: 60, size: 13, spacing: 0, inkTone: "shadows" },
    dark: { mask: 34, strength: 62, size: 13, spacing: 0, inkTone: "shadows" },
  },
  workstation: {
    light: { mask: 24, strength: 58, size: 13, spacing: 0, inkTone: "shadows" },
    dark: { mask: 34, strength: 60, size: 13, spacing: 0, inkTone: "shadows" },
  },
  "discrete-gpu": {
    light: { mask: 14, strength: 62, size: 13, spacing: 0, inkTone: "highlights" },
    dark: { mask: 32, strength: 66, size: 13, spacing: 0, inkTone: "highlights" },
  },
};

export function HardwareFeatureStack() {
  return (
    <section className="v-section v-section--stack" aria-labelledby="stack-title">
      <div className="v-container v-sticky-stack">
        <StickyPane>
          <h2 id="stack-title">先看内存，再看带宽</h2>
          <p className="v-lead v-section__lead">
            本地运行模型，最先卡住你的往往不是峰值算力，而是内存容量、内存带宽与软件后端。
          </p>

          <dl className="v-principles">
            {MEMORY_PRINCIPLES.map((item) => (
              <div key={item.title} className="v-principles__row">
                <dt>{item.title}</dt>
                <dd>{item.detail}</dd>
              </div>
            ))}
          </dl>

          <StackIndex
            items={HARDWARE_SPECIMENS.map(({ id, name, architecture }) => ({ id, name, architecture }))}
          />

          <div className="v-stack-cta">
            <Link href="/topics/hardware-guide" className="v-btn v-btn--line">
              阅读完整硬件选型指南
            </Link>
            <Link href="/blog/local-ai-hardware-math" className="v-text-link">
              原创博客：从 Hugging Face 算清显存与带宽
            </Link>
          </div>
        </StickyPane>

        <div className="v-pane-scroll">
          {HARDWARE_SPECIMENS.map((item, index) => (
            <article key={item.id} id={`hw-${item.id}`} className="v-hw-plate">
              <HardwareEffectPlate
                src={item.imageSrc}
                width={item.imageWidth}
                height={item.imageHeight}
                alt={item.imageAlt}
                objectPosition={item.imagePosition}
                label={item.name}
                eager={index === 0}
                lightSettings={PLATE_PRESETS[item.id].light}
                darkSettings={PLATE_PRESETS[item.id].dark}
                phaseOffset={index * 2.15}
              />

              <div className="v-hw-body">
                <div className="v-hw-caption">
                  <h3>{item.name}</h3>
                  <Link href={asRoute(item.directoryHref)} className="v-text-link">
                    {item.directoryLabel} →
                  </Link>
                </div>

                <p className="v-hw-summary">{item.summary}</p>

                <dl className="v-hw-specs">
                  <div className="v-hw-specs__row">
                    <dt>核心边界</dt>
                    <dd>{item.bottleneck}</dd>
                  </div>
                  <div className="v-hw-specs__row">
                    <dt>常见后端</dt>
                    <dd>{item.backends}</dd>
                  </div>
                </dl>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
