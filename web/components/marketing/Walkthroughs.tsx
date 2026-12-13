"use client";

import {
  ArrowLeft, ArrowRight, ArrowUpRight, Cable, CheckSquare2, Database, GitMerge,
  Layers, ListMinus, RotateCcw, ShieldCheck, SquareTerminal, WifiOff, type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ClientView, Comparison, Permissions, Route, Schema } from "./Setup";
import { Conflicts, LiveQueries, SqlExperiment } from "./LiveQueries";
import { RelationPreview } from "./RelationPreview";
import { Source, SourceContext, type Sources } from "./SourceViewer";
import type { roles as sampleRoles } from "./snippets";
import styles from "./Walkthrough.module.css";

export type { Sources };

type Scene = {
  id: string; aliases?: string[]; label: string; icon: LucideIcon;
  title: string; description: string; outcome: string;
  docs: [string, string]; notice: string; body: ReactNode;
};

const illustration = "Illustration · sample schema and server";
const simulation = "Real clientdb clients · simulated server and network";

export function Walkthroughs({ sources, roles }: { sources: Sources; roles: typeof sampleRoles }) {
  return (
    <SourceContext.Provider value={sources}>
      <Walkthrough id="how-it-works" title="How it works"
        intro={<>The checklist and sidebar read the same local copy. When Maya <a href="#client">checks off “Update docs”</a>, the sidebar goes from <strong>2 open</strong> to <strong>1 open</strong> before the server replies.</>}
        scenes={[
          {
            id: "schema", aliases: ["relations"], label: "Schema", icon: Database,
            title: "Start with your Postgres tables.",
            description: "Keep existing tables or let clientdb create new ones from TypeScript models.",
            outcome: "One relation links a task to its project and the project back to its tasks.",
            docs: ["/docs/schema", "Define a schema"], notice: illustration, body: <Schema />,
          },
          {
            id: "permissions", label: "Permissions", icon: ShieldCheck,
            title: "Decide who can read and edit.",
            description: "Members can rename tasks and check boxes. Only admins get the invite code.",
            outcome: "A non-member receives neither the project nor its tasks.",
            docs: ["/docs/server/permissions", "Define permissions"], notice: illustration, body: <Permissions roles={roles} />,
          },
          {
            id: "route", aliases: ["integration"], label: "Route", icon: Cable,
            title: "Mount one sync route.",
            description: "Keep your sign-in. The route gets the viewer from your session and checks their permissions.",
            outcome: "HTTP picks up your teammate’s changes on the next sync. A WebSocket can push them sooner.",
            docs: ["/docs/transports/http", "Connect your server"], notice: illustration, body: <Route />,
          },
          {
            id: "client", aliases: ["views"], label: "Client", icon: CheckSquare2,
            title: "Check a box. Watch the count.",
            description: "The list and sidebar read the same local tasks. Both update before the server replies.",
            outcome: "Checking Update docs takes the Website project from two open tasks to one.",
            docs: ["/docs/client/reactivity", "Build reactive views"], notice: simulation, body: <ClientView />,
          },
          {
            id: "what-goes-away", label: "What goes away", icon: ListMinus,
            title: "Drop the extra routes.",
            description: "You still write the filter and the edit. You don’t need a separate API for each one.",
            outcome: "The shared sync route replaces this checklist’s list, count and update endpoints. Your authorization and business rules stay on the server.",
            docs: ["/docs/quick-start", "Build a checklist with Postgres"], notice: "Illustration · one checklist implementation", body: <Comparison />,
          },
        ]} />
      <Walkthrough id="how-data-stays-in-sync" title="How data stays in sync"
        intro="Two teammates see the same checklist. Change a task in Postgres or on a laptop and watch when each screen catches up."
        scenes={[
          {
            id: "sql", aliases: ["server"], label: "SQL", icon: SquareTerminal,
            title: "Change a row in SQL. Watch the app update.",
            description: "A Postgres trigger records the change. Only committed edits sync. Each run starts with two open tasks.",
            outcome: "Both teammates see one open task after sync. A rolled-back update leaves both at two.",
            docs: ["/docs/server/postgres", "Set up Postgres"], notice: `${simulation} · No SQL runs here.`, body: <Sql />,
          },
          {
            id: "loading", aliases: ["data"], label: "Loading", icon: Layers,
            title: "Load the checklist now. Fetch comments when opened.",
            description: "The tasks are already here. A thread can wait until someone opens it.",
            outcome: "The first read loads that task’s comments. Reopening a loaded thread needs no new request.",
            docs: ["/docs/guides/load-modes", "Choose what loads"], notice: "Real client loads · simulated server", body: <Loading />,
          },
          {
            id: "offline", aliases: ["writes"], label: "Offline", icon: WifiOff,
            title: "Keep editing offline.",
            description: "Maya sees her edit now. Sam sees it once she reconnects and the server accepts it.",
            outcome: "Maya sees one open task while Sam still sees two. When the edit syncs, both see one.",
            docs: ["/docs/storage", "Offline storage"], notice: simulation,
            body: <div className={styles.wide}>
              <LiveQueries offline />
              <p className={styles.aside}>This demo resets on reload. IndexedDB can save edits between visits, not the app itself.</p>
            </div>,
          },
          {
            id: "conflicts", label: "Conflicts", icon: GitMerge,
            title: "What if both people edit the same task?",
            description: "Maya checks off “Update docs” or renames it. Sam renames it. Try either save order.",
            outcome: "Different fields survive. For the same field, the last change the server commits wins.",
            docs: ["/docs/try", "Run two clients locally"], notice: simulation,
            body: <div className={styles.wide}>
              <Conflicts />
            </div>,
          },
        ]}>
        <div className={styles.takeaways}>
          <div>
            <a href="#offline"><WifiOff />Offline edits <ArrowRight /></a>
            <p>Maya checks a box offline. If the server refuses the edit when she reconnects, the checkmark disappears. Sam never sees it.</p>
          </div>
          <div>
            <a href="#conflicts"><GitMerge />Conflicting edits <ArrowRight /></a>
            <p>A checkmark and a new title both survive. For two titles, the last one the server commits wins. Device clocks don’t decide.</p>
          </div>
        </div>
      </Walkthrough>
    </SourceContext.Provider>
  );
}

function Sql() {
  const [trigger, setTrigger] = useState(false);
  return (
    <>
      <div className={styles.left}>
        <Source reveal={trigger} file={trigger ? "trigger" : "sql"}>
          <button className={styles.trigger} type="button" aria-pressed={trigger} onClick={() => setTrigger(!trigger)}>
            {trigger ? "Show the update" : "Show the trigger"}
          </button>
        </Source>
        <div className={styles.explain}>
          <p>{trigger
            ? "Setup installs this trigger on the synced table. Postgres rolls back the capture if the transaction fails."
            : "SQL bypasses client write rules. Read permissions still decide who sees the result."}</p>
        </div>
      </div>
      <div className={styles.preview}><SqlExperiment /></div>
    </>
  );
}

function Loading() {
  const [mode, setMode] = useState<"lazy" | "eager">("lazy");
  return (
    <>
      <div className={styles.left}>
        <Source file="lazy" />
        <div className={styles.explain}>
          <code>load: "{mode}"</code>
          <p>{mode === "lazy"
            ? "Each thread loads on its first read. Open it again to read the same comments locally."
            : "All three readable comments arrive with the tasks. Opening either thread needs no extra request."}</p>
        </div>
      </div>
      <div className={styles.preview}><RelationPreview onModeChange={setMode} /></div>
    </>
  );
}

// A reader can reach an action before the rest of the demo has scrolled into view.
// Move only as far as needed, without inheriting the docs' sticky-header offset.
function reveal(element: HTMLElement) {
  const { top, bottom } = element.getBoundingClientRect();
  if (top >= 12 && bottom <= window.innerHeight - 12) return;
  const offset = top < 12 ? top - 12 : Math.min(top - 12, bottom + 12 - window.innerHeight);
  window.scrollBy({ top: offset, behavior: "instant" });
}

function Walkthrough({ id, title, intro, scenes, children }: {
  id: string; title: string; intro: ReactNode; scenes: Scene[]; children?: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const [visited, setVisited] = useState(() => new Set([0]));
  const [resets, setResets] = useState<Record<string, number>>({});
  const current = scenes[index]!;
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  function select(next: number, focus: boolean) {
    setVisited((seen) => seen.has(next) ? seen : new Set([...seen, next]));
    setIndex(next);
    requestAnimationFrame(() => {
      if (focus) heading.current?.focus({ preventScroll: true });
      if (panel.current) reveal(panel.current);
    });
  }

  useEffect(() => {
    function followHash() {
      const hash = window.location.hash.slice(1);
      const next = scenes.findIndex((scene) => hash === scene.id || scene.aliases?.includes(hash));
      if (next >= 0) select(next, true);
    }
    followHash();
    window.addEventListener("hashchange", followHash);
    return () => window.removeEventListener("hashchange", followHash);
  }, [scenes]);

  function change(next: number, focus = true) {
    window.history.replaceState(window.history.state, "", `#${scenes[next]!.id}`);
    select(next, focus);
  }

  return (
    <section className={styles.section} aria-labelledby={id} onClick={(event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!link) return;
      const next = scenes.findIndex((scene) => `#${scene.id}` === link.hash);
      if (next < 0) return;
      event.preventDefault();
      change(next, !link.closest('[role="navigation"]'));
    }}>
      <div className={styles.lead}>
        <h2 id={id} tabIndex={-1}>{title}</h2>
        <p>{intro}</p>
      </div>
      <div className={styles.deck} ref={panel}>
        <div className={styles.outline} role="navigation" aria-label={`${title} topics`}>
          {scenes.map(({ id, label, icon: Icon }, position) => (
            <a key={id} href={`#${id}`} aria-current={position === index ? "step" : undefined}>
              <Icon size={18} aria-hidden />{label}
            </a>
          ))}
        </div>
        <div className={styles.caption}>
          <div aria-live="polite" aria-atomic="true">
            <h3 ref={heading} tabIndex={-1}>{current.title}</h3>
            <p>{current.description}</p>
          </div>
          <button type="button" className={styles.reset} aria-label="Reset example" title="Reset example"
            onClick={() => setResets({ ...resets, [current.id]: (resets[current.id] ?? 0) + 1 })}>
            <RotateCcw size={16} aria-hidden /><span>Reset</span>
          </button>
        </div>
        {scenes.map((scene, position) => (
          <div id={scene.id} key={scene.id} className={styles.scene} data-active={position === index}>
            {scene.aliases?.map((alias) => <span key={alias} id={alias} />)}
            <div className={styles.static}>
              <h3>{scene.title}</h3>
              <p>{scene.description} {scene.outcome}</p>
              <a href={scene.docs[0]}>{scene.docs[1]} <ArrowUpRight /></a>
            </div>
            {visited.has(position) && (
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
        <div className={styles.note}>
          <span>{current.notice}</span>
          <a href={current.docs[0]}>{current.docs[1]} <ArrowUpRight aria-hidden /></a>
        </div>
        <div className={styles.controls} role="group" aria-label={`${title} steps`}>
          <button type="button" disabled={index === 0} onClick={() => change(index - 1)}><ArrowLeft size={17} />Back</button>
          <div className={styles.progress}>
            <span>{index + 1} of {scenes.length} · {current.label}</span>
            <div>
              {scenes.map(({ id, label }, position) => (
                <button key={id} type="button" aria-label={`Step ${position + 1}: ${label}`} title={label}
                  aria-current={index === position ? "step" : undefined} onClick={() => change(position)} />
              ))}
            </div>
          </div>
          <button type="button" disabled={index === scenes.length - 1} onClick={() => change(index + 1)}>Next<ArrowRight size={17} /></button>
        </div>
      </div>
      {children}
    </section>
  );
}
