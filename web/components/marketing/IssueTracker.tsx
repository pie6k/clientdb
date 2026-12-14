"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import checkpoints from "./trackerData.json";
import styles from "./Tracker.module.css";

export function IssueTracker() {
  const [count, setCount] = useState(checkpoints.length);
  const current = checkpoints[count - 1]!;
  const features = `${count} ${count === 1 ? "feature" : "features"}`;
  const progress = (count - 1) / (checkpoints.length - 1);

  return (
    <div className={styles.tracker}>
      <div className={styles.labels}>
        <span>Issue tracker: <strong>{features}</strong></span>
        <span>+ {current.feature}</span>
      </div>
      <input
        className={styles.slider}
        type="range" min={1} max={checkpoints.length} value={count}
        aria-label="Issue tracker features"
        aria-valuetext={`${features}, latest: ${current.feature}`}
        onChange={event => setCount(event.currentTarget.valueAsNumber)}
        style={{ backgroundSize: `${progress * 100}% 7px, 100% 7px` }}
      />
      <div className={styles.ticks} aria-hidden>
        {checkpoints.map(({ feature }, i) => <span key={feature} data-selected={count === i + 1}>{i + 1}</span>)}
      </div>

      <table className={styles.comparison} aria-label={`Issue tracker code after ${features}`}>
        <thead>
          <tr><th scope="col">Next.js + Prisma</th><th scope="col">With clientdb</th></tr>
        </thead>
        <tbody>
          <tr className={styles.primary}>
            <td><strong>{current.actions}</strong> Server {current.actions === 1 ? "Action" : "Actions"}</td>
            <td><strong>1</strong> sync route</td>
          </tr>
          <tr>
            <td><b>{current.revalidations}</b> revalidation {current.revalidations === 1 ? "site" : "sites"}</td>
            <td><b>0</b> revalidation sites</td>
          </tr>
          <tr>
            <td><b>{current.helpers}</b> lines in access helpers</td>
            <td><b>{current.permissions}</b> lines in permission files</td>
          </tr>
          <tr>
            <td><b>+{current.conventionalTS.toLocaleString("en-US")}</b> TypeScript lines</td>
            <td><b>+{current.clientdbTS.toLocaleString("en-US")}</b> TypeScript lines</td>
          </tr>
        </tbody>
      </table>
      <p className={styles.note} aria-live="polite">{current.note}</p>

      <details className={styles.method}>
        <summary>How we counted <ChevronDown size={16} aria-hidden /></summary>
        <p>We added the same features to two copies of a Next.js + Prisma app, one with clientdb 0.9.2. Each stop shows cumulative counts after one more feature ticket in our private benchmark (<code>fef9b57</code>). We skipped a bug fix with no net change.</p>
        <p>We counted exported Server Actions for writes and places that call <code>revalidatePath</code>, not requests or page loads. The conventional build adds no API routes. The clientdb build adds no Server Actions and one route file for all sync operations. Both keep the same auth route.</p>
        <p>Access helpers count lines in <code>src/lib/team.ts</code> and <code>src/lib/access.ts</code>. Other checks live inside actions and pages. Permission files count all of <code>src/sync/permissions/</code>. These are file sizes, not counts of rules.</p>
        <p>TypeScript shows net growth from 1,482 lines across tracked <code>.ts</code> and <code>.tsx</code> files in <code>src/</code>, including setup, permissions, comments and blanks. The finished apps are about the same size: 2,610 vs. 2,596 lines, or 3,022 vs. 3,033 including the Prisma schema and SQL migrations.</p>
      </details>
    </div>
  );
}
