import { codeToHtml } from "shiki";
import { SHIKI_OPTIONS } from "../../lib/highlight";
import styles from "./Guide.module.css";
import { IssueTracker } from "./IssueTracker";
import { files, roles } from "./snippets";
import { Walkthroughs, type Sources } from "./Walkthroughs";

// Only trusted, checked files reach the highlighter. Keep the grammar and the
// folding work on the server, and the entire source available to Copy.
async function highlight({ title, code, lang = "ts", folds = [] }: {
  title: string; code: string; lang?: string; folds?: readonly (readonly [string, string])[];
}) {
  const lines = code.split("\n");
  const hidden = new Set<number>();
  for (const [start, end] of folds) {
    const first = lines.findIndex((line) => line.startsWith(start));
    const last = end ? lines.findIndex((line, index) => index > first && line.startsWith(end)) : lines.length;
    if (first < 0 || last < 0) throw new Error(`Invalid fold in ${title}: ${start} → ${end}`);
    for (let index = first; index < last; index++) hidden.add(index + 1);
  }
  const html = await codeToHtml(code, {
    ...SHIKI_OPTIONS, lang, tabindex: false,
    transformers: [{
      name: "walkthrough:fold",
      line(node, number) {
        if (/checked=\{todo.done\}|\.where\(\{ projectId, done: false \}\)|\.count;/.test(lines[number - 1]!)) {
          node.properties["data-read"] = "";
        }
        if (!hidden.has(number)) return;
        node.properties["data-fold"] = "";
        if (!hidden.has(number - 1)) node.properties["data-gap"] = "";
      },
    }],
  });
  return { title, code, html, folded: hidden.size };
}

export async function Guide() {
  const sources = Object.fromEntries(await Promise.all(Object.entries(files).map(async ([id, file]) => {
    return [id, await highlight(file)];
  }))) as Sources;
  return (
    <>
      <Walkthroughs sources={sources} roles={roles} />
      <div className={styles.guide}>
        <IssueTracker />
      </div>
    </>
  );
}
