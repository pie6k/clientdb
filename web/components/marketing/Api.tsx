import { ArrowRight } from "lucide-react";
import { codeToHtml } from "shiki";
import { ApiTabs } from "./ApiTabs";
import styles from "./Landing.module.css";
import { snippets } from "./snippets";

export async function Api() {
  const panels = await Promise.all(snippets.map(async (snippet) => {
    // Only the local, type-checked examples reach Shiki. Keep it out of the browser bundle.
    const html = await codeToHtml(snippet.code, { lang: "ts", theme: "github-light", tabindex: false });
    return {
      label: snippet.label,
      code: snippet.code,
      content: (
        <>
          <div className={styles.code} dangerouslySetInnerHTML={{ __html: html }} />
          <div className={styles.description}>
            <h2>{snippet.heading}</h2>
            <p>{snippet.detail}</p>
            <a href={snippet.href}>{snippet.link} <ArrowRight /></a>
          </div>
        </>
      ),
    };
  }));
  return <ApiTabs panels={panels} />;
}
