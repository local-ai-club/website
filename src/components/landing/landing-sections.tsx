import Link from "next/link";

import {
  HardwareEffectPlate,
  type PartialFilterSettings,
} from "@/components/landing/hardware-effect-plate";
import { asRoute } from "@/lib/routes";
import { HARDWARE_SPECIMENS, MEMORY_PRINCIPLES } from "@/modules/landing/data";

const PLATE_SETTINGS: {
  light: PartialFilterSettings;
  dark: PartialFilterSettings;
} = {
  light: {
    mask: 22,
    strength: 32,
    size: 0,
    spacing: 0,
    palette: "original",
  },
  dark: {
    mask: 30,
    strength: 34,
    size: 0,
    spacing: 0,
    palette: "original",
  },
};

export function HardwareFeatureStack() {
  return (
    <section className="v-section v-section--stack" aria-labelledby="stack-title">
      <div className="v-container v-sticky-stack">
        <div className="v-pane-sticky">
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

          <ol className="v-stack-index" aria-label="三类桌面硬件形态">
            {HARDWARE_SPECIMENS.map((item) => (
              <li key={item.id} className="v-stack-index__item">
                <a href={`#hw-${item.id}`} className="v-stack-index__link">
                  <span className="v-stack-index__name">{item.name}</span>
                  <span className="v-stack-index__arch">{item.architecture}</span>
                </a>
              </li>
            ))}
          </ol>

          <div className="v-stack-cta">
            <Link href="/topics/hardware-guide" className="v-btn v-btn--line">
              阅读完整硬件选型指南
            </Link>
            <Link href="/blog/local-ai-hardware-math" className="v-text-link">
              原创博客：从 Hugging Face 算清显存与带宽
            </Link>
          </div>
        </div>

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
                lightSettings={PLATE_SETTINGS.light}
                darkSettings={PLATE_SETTINGS.dark}
                phaseOffset={index * 2.15}
              />

              <div className="v-hw-body">
                <div className="v-hw-caption">
                  <h3>{item.name}</h3>
                  <Link href={asRoute(item.directoryHref)} className="v-text-link">
                    筛选目录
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
