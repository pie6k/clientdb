"use client";

import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ClientView, Permissions, Route, Schema, type SchemaPath } from "./Setup";
import { Conflicts, Offline, SqlExperiment } from "./LiveQueries";
import { RelationPreview } from "./RelationPreview";
import { IssueTracker } from "./IssueTracker";
import { CodeTabs, SourceContext, type Sources } from "./SourceViewer";
import styles from "./Walkthrough.module.css";

export type { Sources };

type Scene = {
  id: string; aliases?: string[]; label: string; title: string; description: string;
  outcome: string; docs: string; note?: string; body: ReactNode;
};

const simulated = "Real clients · simulated server and network";

export function Walkthroughs({ sources }: { sources: Sources }) {
  const [path, setPath] = useState<SchemaPath>("generator");
  const setup: Scene[] = [
    {
      id: "schema", label: "Schema", title: "Define your data schema",
      description: "Start with a Prisma schema, infer one from Postgres or write your models in TypeScript.",
      outcome: "For an existing database, run npx prisma db pull in a configured Prisma project and review the inferred relations.",
      docs: "/docs/schema", body: <Schema path={path} onChange={setPath} />,
    },
    {
      id: "relations", label: "Add relations", title: "Add relations",
      description: "Link each task to its project. The inverse gives you the tasks on a project, too.",
      outcome: "Use t.belongsTo with an inverse to read todo.project and project.todos.",
      docs: "/docs/schema", body: <Schema path="native" relations onChange={setPath} />,
    },
    {
      id: "permissions", label: "Set permissions", title: "Set permissions",
      description: "Signed-in users see public projects. Admins can see and rename any project.",
      outcome: "The server checks the signed-in viewer before sending rows or accepting edits.",
      docs: "/docs/server/permissions", note: "Simulated sessions", body: <Permissions />,
    },
    {
      id: "route", aliases: ["integration"], label: "Add a sync route", title: "Add one sync route",
      description: "The server uses your session to filter the initial sync and check writes. Reads of synced rows stay local.",
      outcome: "HTTP handles sync. A long-running Node server can also push updates over a WebSocket.",
      docs: "/docs/transports/http", note: "Illustrated HTTP sync · simplified payload and SQL", body: <Route prisma={path !== "native"} />,
    },
    {
      id: "client", aliases: ["views"], label: "Use the client", title: "Read and edit local projects",
      description: "Rename Website as an admin. The project list updates before the server confirms the edit.",
      outcome: "The same client tracks reads across components, so you don’t have to refresh each one.",
      docs: "/docs/client/reactivity", note: simulated, body: <ClientView />,
    },
    {
      id: "comparison", aliases: ["workflow", "what-goes-away"], label: "Compare the code", title: "Simplify your backend and frontend",
      description: "We built the same issue tracker twice. Move the slider to see what each feature added.",
      outcome: "One sync route handles multiple operations. Permissions and business rules still belong on the server.",
      docs: "/docs/quick-start", body: <IssueTracker />,
    },
  ];
  const sync: Scene[] = [
    {
      id: "sql", aliases: ["server"], label: "SQL", title: "Change a row in Postgres",
      description: "Complete “Update docs” with SQL. A trigger records the edit. Only committed changes sync. Each run starts fresh.",
      outcome: "Both devices show one open task after sync. A rolled-back update leaves both at two.",
      docs: "/docs/server/postgres", note: `${simulated} · No SQL runs here`,
      body: <>
        <CodeTabs compact label="SQL example" options={[["sql", "Update"], ["trigger", "Trigger"]]} />
        <SqlExperiment />
      </>,
    },
    {
      id: "loading", aliases: ["data"], label: "Load on demand", title: "Load comments when needed",
      description: "The checklist loads up front. Open a thread twice to see when the client needs the server.",
      outcome: "With lazy loading, only the first read fetches each thread. Eager loading includes both at startup.",
      docs: "/docs/guides/load-modes", note: "Real client loads · simulated server",
      body: <Loading />,
    },
    {
      id: "offline", aliases: ["writes"], label: "Edit offline", title: "Keep editing offline",
      description: "Take Maya offline and check a task. Sam sees the change only after Maya reconnects and the server accepts it.",
      outcome: "Maya’s count drops from two open tasks to one immediately. A refused edit restores the checkbox.",
      docs: "/docs/storage", note: `${simulated} · Resets on reload`, body: <Offline />,
    },
    {
      id: "conflicts", label: "Resolve conflicts", title: "What if both people edit the same task?",
      description: "Different fields keep both edits. For the same field, the last change the server commits wins.",
      outcome: "Two titles don’t merge. Device clocks don’t decide which one survives.",
      docs: "/docs/try", note: simulated, body: <Conflicts />,
    },
  ];
  return (
    <SourceContext.Provider value={sources}>
      <Walkthrough id="how-it-works" title="How it works" scenes={setup} skipRelations={path !== "native"}
        onRelations={() => setPath("native")} end={["#how-data-stays-in-sync", "How data stays in sync"]} />
      <Walkthrough id="how-data-stays-in-sync" title="How data stays in sync" scenes={sync}
        end={["/docs/quick-start", "Get started"]} />
    </SourceContext.Provider>
  );
}

function Loading() {
  const [mode, setMode] = useState<"lazy" | "eager">("lazy");
  return <>
    <div>
      <CodeTabs compact label="Thread example" options={[["lazy", "Read comments"]]} />
      <p className={styles.hint}><code>load: "{mode}"</code> {mode === "lazy" ? "loads each thread on its first read." : "includes all readable comments at startup."}</p>
    </div>
    <RelationPreview onModeChange={setMode} />
  </>;
}

// Keep the step in place if it already fits. The site-wide docs header
// offset doesn't apply to this page.
function reveal(element: HTMLElement) {
  const { top, bottom } = element.getBoundingClientRect();
  if (top >= 12 && bottom <= window.innerHeight - 12) return;
  const offset = top < 12 ? top - 12 : Math.min(top - 12, bottom + 12 - window.innerHeight);
  window.scrollBy({ top: offset, behavior: "instant" });
}

function Walkthrough({ id, title, scenes, skipRelations, onRelations, end }: {
  id: string; title: string; scenes: Scene[]; skipRelations?: boolean; onRelations?: () => void; end: [string, string];
}) {
  const [navigation, setNavigation] = useState<{ id: string } | null>(null);
  const selection = navigation?.id ?? scenes[0]!.id;
  const [visited, setVisited] = useState(() => new Set([selection]));
  const [resets, setResets] = useState<Record<string, number>>({});
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const steps = scenes.filter((scene) => !skipRelations || scene.id !== "relations");
  const index = steps.findIndex((scene) => scene.id === selection);
  const current = steps[index]!;
  const next = steps[index + 1];

  function select(scene: Scene) {
    if (scene.id === "relations") onRelations?.();
    setVisited((seen) => seen.has(scene.id) ? seen : new Set([...seen, scene.id]));
    setNavigation({ id: scene.id });
  }

  // Move focus once the new title is in the DOM, before another keystroke can
  // land on the newly selected step's controls.
  useLayoutEffect(() => {
    if (!navigation) return;
    heading.current?.focus({ preventScroll: true });
    if (panel.current) reveal(panel.current);
  }, [navigation]);

  useEffect(() => {
    function followHash() {
      const hash = window.location.hash.slice(1);
      const target = scenes.find((scene) => hash === scene.id || scene.aliases?.includes(hash));
      if (target) select(target);
    }
    followHash();
    window.addEventListener("hashchange", followHash);
    return () => window.removeEventListener("hashchange", followHash);
  }, []);

  function go(scene: Scene) {
    window.history.replaceState(window.history.state, "", `#${scene.id}`);
    select(scene);
  }

  return (
    <section className={styles.section} aria-labelledby={id}>
      <div ref={panel} className={styles.panel}>
        <h2 id={id} tabIndex={-1}>{title}</h2>
        <div className={styles.caption}>
          <h3 ref={heading} tabIndex={-1}>{current.title}</h3>
          <p>{current.description}</p>
        </div>
        {scenes.map((scene) => (
          <div key={scene.id} id={scene.id} data-active={scene === current} className={styles.scene}>
            {scene.aliases?.map((alias) => <span key={alias} id={alias} />)}
            <div className={styles.static}>
              <h3>{scene.title}</h3>
              <p>{scene.description} {scene.outcome}</p>
              <a href={scene.docs}>Documentation <ArrowRight aria-hidden /></a>
            </div>
            {visited.has(scene.id) && (
              <div key={resets[scene.id] ?? 0} className={styles.stage} onClick={(event) => {
                const action = (event.target as Element).closest("button, input");
                const experiment = action?.closest<HTMLElement>("[data-experiment]");
                if (experiment) requestAnimationFrame(() => reveal(experiment));
              }}>
                {scene.body}
              </div>
            )}
          </div>
        ))}
        <div className={styles.navigation}>
          <div className={styles.progress}>
            {index > 0 && <button type="button" onClick={() => go(steps[index - 1]!)}>
              <ArrowLeft size={16} aria-hidden />Back
            </button>}
            <span role="status" aria-label={`Step ${index + 1} of ${steps.length}`}>{index + 1} / {steps.length}</span>
          </div>
          {current.note && <div className={styles.note}>
            {current.note}
            {id === "how-data-stays-in-sync" &&
              <button type="button" aria-label="Reset example" title="Reset example"
                onClick={() => setResets({ ...resets, [current.id]: (resets[current.id] ?? 0) + 1 })}>
                <RotateCcw size={15} aria-hidden />
              </button>}
          </div>}
          {next ? <button type="button" className={styles.next} onClick={() => go(next)}>
            Next: {next.label} <ArrowRight size={18} aria-hidden />
          </button> : <a className={styles.next} href={end[0]}>{end[1]} <ArrowRight aria-hidden /></a>}
        </div>
      </div>
    </section>
  );
}
