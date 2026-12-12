"use client";

import { Tabs } from "radix-ui";
import type { ReactNode } from "react";
import { CopyButton } from "../CodeFrame";
import styles from "./Landing.module.css";

type Panel = { label: string; code: string; content: ReactNode };

export function ApiTabs({ panels }: { panels: Panel[] }) {
  return (
    <Tabs.Root defaultValue={panels[0]?.label} className={styles.api}>
      <Tabs.List aria-label="TypeScript API" className={styles.tabs}>
        {panels.map(({ label }) => (
          <Tabs.Trigger key={label} value={label}>{label}</Tabs.Trigger>
        ))}
      </Tabs.List>
      {panels.map(({ label, code, content }) => (
        <Tabs.Content className={styles.panel} key={label} value={label}>
          <div className={styles.copy}><CopyButton getText={() => code} /></div>
          {content}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
