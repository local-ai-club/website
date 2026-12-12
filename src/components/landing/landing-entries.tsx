import Link from "next/link";

import { LANDING_ENTRIES } from "@/modules/landing/data";

export function LandingEntries() {
  return (
    <section className="v-entries" aria-labelledby="entries-title">
      <div className="v-container">
        <h2 id="entries-title" className="v-entries__title">
          从这里开始
        </h2>
        <ul className="v-entries__list">
          {LANDING_ENTRIES.map((item, index) => (
            <li key={item.href} className="v-entries__item">
              <Link href={item.href} className="v-entries__link">
                <span className="v-entries__index v-num">{String(index + 1).padStart(2, "0")}</span>
                <span className="v-entries__name">
                  {item.title}
                  <span className="v-entries__arrow" aria-hidden="true">
                    →
                  </span>
                </span>
                <span className="v-entries__detail">{item.detail}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
