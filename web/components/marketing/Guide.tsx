import { ArrowRight } from "lucide-react";
import { CodeFrameShell } from "../CodeFrame";
import { AccessPreview } from "./AccessPreview";
import { Highlighted } from "./Api";
import styles from "./Guide.module.css";
import { IssueTracker } from "./IssueTracker";
import { LiveQueries } from "./LiveQueries";
import { LoadModes, WriteSources, WriteTimeline } from "./Plates";
import { RelationPreview } from "./RelationPreview";
import { examples } from "./snippets";

function Example({ title, code }: { title: string; code: string }) {
  return (
    <CodeFrameShell className={styles.example} title={title}>
      <Highlighted code={code} />
    </CodeFrameShell>
  );
}

function Workflow() {
  return (
    <section aria-labelledby="how-it-works">
      <div className={styles.lead}>
        <h2 id="how-it-works" tabIndex={-1}>A new view without a new request.</h2>
        <p>Your app lists open todos. Now the sidebar needs a count. Where does that number come from?</p>
      </div>
      <div className={styles.pair}>
        <div>
          <Example title="With a REST endpoint" code={examples.request} />
          <p>Ask the server for the count, handle the wait and refresh it when the list changes. Or calculate it from a cache if you know you have the whole list.</p>
        </div>
        <div>
          <Example title="With clientdb" code={examples.local} />
          <p>One route on your Node.js server keeps the device in sync. The list and the count query the same local data, so neither needs its own endpoint.</p>
        </div>
      </div>
    </section>
  );
}

function Relations() {
  return (
    <section aria-labelledby="relations">
      <div className={styles.lead}>
        <h2 id="relations">Follow relations in TypeScript.</h2>
        <p>Now show the project and author beside each todo. TypeScript knows both relations from your schema. Here, projects and users sync at launch, so reading their names makes no request.</p>
        <p>Comments load on demand. Open a thread and clientdb requests just that todo’s comments. Open it again and they’re already on the device.</p>
      </div>
      <div className={styles.pair}>
        <Example title="Reading a todo’s relations" code={examples.relations} />
        <RelationPreview />
      </div>
      <a href="/docs/client/queries">Read related rows <ArrowRight /></a>
    </section>
  );
}

function Selection() {
  return (
    <section className={styles.split} aria-labelledby="data">
      <div>
        <h2 id="data">Choose what lives on the device.</h2>
        <p>A local count only includes rows on the device. Use your Prisma models or a TypeScript schema to choose which rows arrive up front and which load later.</p>
        <dl className={styles.modes}>
          <dt>On launch</dt>
          <dd>For small collections, load all the rows the user can read. The count is complete even offline.</dd>
          <dt>On demand</dt>
          <dd>Fetch related rows when you first open them. For larger sets, request a page at a time from the server.</dd>
          <dt>Server only</dt>
          <dd>Keep whole models on the server, or omit individual fields like password hashes.</dd>
        </dl>
        <a href="/docs/guides/load-modes">Choose a load mode <ArrowRight /></a>
      </div>
      <LoadModes />
    </section>
  );
}

function Permissions() {
  return (
    <section aria-labelledby="permissions">
      <div className={styles.lead}>
        <h2 id="permissions">Your server decides who sees what.</h2>
        <p>Loading a model doesn’t grant access. Here, only project members can read a project. Mark the invite code as restricted in the schema and a second rule sends it only to admins.</p>
      </div>
      <div className={styles.split}>
        <Example title="Project read rules" code={examples.rules} />
        <AccessPreview />
      </div>
      <p className={styles.note}>When someone leaves a project, their device drops the row on the next sync. Write rules separately check which fields a user may change.</p>
      <a href="/docs/server/permissions">Define permissions <ArrowRight /></a>
    </section>
  );
}

function Views() {
  return (
    <section className={styles.split} aria-labelledby="views">
      <div>
        <h2 id="views">One edit updates every view that reads it.</h2>
        <p>In React, wrap a component with <code>live</code> or read a value with <code>useLive</code>. clientdb tracks which fields and queries each view reads. You don’t have to remember which counts to refresh.</p>
        <p><span className={styles.hint}>Check a box and watch both counts. </span>Even offline, edits update the list and count together. The other device catches up when you reconnect.</p>
        <a href="/docs/client/reactivity">Build reactive views <ArrowRight /></a>
      </div>
      <LiveQueries />
    </section>
  );
}

function Writes() {
  return (
    <section className={styles.split} aria-labelledby="writes">
      <div>
        <h2 id="writes">Offline edits survive a restart.</h2>
        <p>Enable IndexedDB in the browser or SQLite in Swift. clientdb saves the local data and pending edits together, so users can close the app and pick up where they left off.</p>
        <p>On reconnect, the server checks each write. If access changed while the user was away, clientdb rolls back a refused edit and tells your app why.</p>
        <p>Two people edited the same row? Changes to different fields both stick. For the same field, the last change committed on the server wins.</p>
        <a href="/docs/server/conflicts">Conflicts and rejections <ArrowRight /></a>
      </div>
      <WriteTimeline />
    </section>
  );
}

function ServerChanges() {
  return (
    <section className={styles.server} aria-labelledby="server">
      <h2 id="server">Your existing writes sync, too.</h2>
      <p>Keep writing to Postgres with Prisma, SQL or a webhook. A trigger on each synced table records the change in the same transaction. clientdb sends it to the devices allowed to see it.</p>
      <WriteSources />
      <div className={styles.pair}>
        <div>
          <h3>Sync over HTTP</h3>
          <p>By default the browser checks on load, on focus, after writes and every 30 seconds while visible. This works on serverless hosts without a background process.</p>
          <a href="/docs/transports/http">HTTP and Next.js <ArrowRight /></a>
        </div>
        <div>
          <h3>Push updates over WebSockets</h3>
          <p>For shared views where changes need to appear as they happen, use a long-running Node.js server. Each client catches up from its last sync after a disconnect.</p>
          <a href="/docs/transports/websocket">Live connections <ArrowRight /></a>
        </div>
      </div>
    </section>
  );
}

function Integration() {
  return (
    <section className={styles.split} aria-labelledby="integration">
      <div>
        <h2 id="integration">Start with one route in your app.</h2>
        <p>Choose the models for one screen, define their rules and pass them to the sync engine. Connect your existing session lookup so the engine knows who’s asking.</p>
        <p>The engine runs inside your Node.js server. Keep your other API routes and your Postgres tables. There’s no separate service to deploy.</p>
        <a href="/docs/transports/node">Using Node.js without Next.js <ArrowRight /></a>
      </div>
      <Example title="Next.js · /api/sync/[...path]" code={examples.route} />
    </section>
  );
}

export function Guide() {
  return (
    <div className={styles.guide}>
      <Workflow />
      <Relations />
      <Selection />
      <Permissions />
      <Views />
      <Writes />
      <ServerChanges />
      <IssueTracker />
      <Integration />
    </div>
  );
}
