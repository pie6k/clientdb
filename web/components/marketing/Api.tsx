import { ArrowRight } from "lucide-react";
import { codeToHtml } from "shiki";
import { SHIKI_THEMES } from "../../lib/highlight";
import { ApiTabs } from "./ApiTabs";
import styles from "./Landing.module.css";
import { snippets } from "./snippets";

// Only local, type-checked examples reach Shiki. Keep it out of the browser bundle.
export async function Highlighted({ code, className }: { code: string; className?: string }) {
  const html = await codeToHtml(code, {
    lang: "ts",
    themes: SHIKI_THEMES,
    defaultColor: false,
    // Keep GitHub's hues with enough contrast on the landing's light panels.
    colorReplacements: { "github-light": { "#e36209": "#b94c06", "#d73a49": "#c73141" } },
    tabindex: false,
  });
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Api() {
  const panels = snippets.map((snippet) => {
    return {
      label: snippet.label,
      code: snippet.code,
      content: (
        <>
          <Highlighted code={snippet.code} className={styles.code} />
          <div className={styles.description}>
            <h2>{snippet.heading}</h2>
            <p>{snippet.detail}</p>
            <a href={snippet.href}>{snippet.link} <ArrowRight /></a>
          </div>
        </>
      ),
    };
  });
  return <ApiTabs panels={panels} />;
}
