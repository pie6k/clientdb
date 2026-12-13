"use client";

import type { TransactionHandle } from "@clientdb/client";
import { createTestClient, LoopbackServer } from "@clientdb/client/testing";
import { live, useLive } from "@clientdb/react";
import {
  ArrowRightLeft, Check, CircleAlert, CircleCheck, Clock, Database, Folder, Laptop,
  ListTodo, Monitor, PanelLeft, Play, RefreshCw, Undo2, Wifi, WifiOff,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { checklistSchema, seed, website } from "./experimentData";
import styles from "./Experiments.module.css";

const schema = checklistSchema("lazy");

function createPair(refuseNext = false) {
  const server = new LoopbackServer(schema, {
    mode: "manual",
    validate: () => {
      if (!refuseNext) return null;
      refuseNext = false;
      return { code: "Forbidden", message: "Edit refused" };
    },
  });
  for (const [model, rows] of Object.entries(seed)) server.seed(model, rows);
  const maya = createTestClient(schema, { server, viewer: { model: "user", id: "maya" } });
  const sam = createTestClient(schema, { server, viewer: { model: "user", id: "sam" } });
  return { server, maya, sam };
}

type Pair = ReturnType<typeof createPair>;
type DatabaseClient = Pair["maya"]["db"];

function OpenCount({ db, name }: { db: DatabaseClient; name: string }) {
  const count = useLive(() => {
    return db.todo.where({ projectId: website.id, done: false }).count;
  });
  return (
    <span role="status" aria-atomic="true" className={styles.count}>
      <span className={styles.sr}>{name}, {website.name}: </span>
      <strong key={count}>{count} open</strong>
    </span>
  );
}

type RowProps = {
  db: DatabaseClient;
  name: string;
  track?: (handle: TransactionHandle) => void;
  locked?: boolean;
  authors?: boolean;
};

const Rows = live(({ db, name, track, locked, authors }: RowProps) => {
  return (
    <div className={styles.rows}>
      {db.todo.where({ projectId: website.id }).orderBy("id").all.map((todo) => (
        <label key={todo.id}>
          <input
            type="checkbox"
            aria-label={track ? todo.title : `${name}: ${todo.title}`}
            disabled={!track || locked}
            checked={todo.done}
            onChange={(event) => track?.(todo.update({ done: event.target.checked }))}
          />
          <Check aria-hidden="true" />
          <span>
            <span>{todo.title}</span>
            {authors && <small>by {todo.author?.name}</small>}
          </span>
        </label>
      ))}
    </div>
  );
});

function Device({ name, db, action, children }: {
  name: "Maya" | "Sam";
  db: DatabaseClient;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={styles.window} role="group" aria-label={name}>
      <div className={styles.bar}>
        <strong>{name === "Maya" ? <Laptop /> : <Monitor />}{name}</strong>
        {action}
      </div>
      <div className={styles.project}>
        <span><Folder />{website.name}</span>
        <OpenCount db={db} name={name} />
      </div>
      {children}
    </div>
  );
}

type Editor = {
  pair: Pair;
  online: boolean;
  pending: number;
  result: "Synced" | "Confirmed" | "Refused";
  replaying: boolean;
};

export function LiveQueries({ offline = false, onEdit }: { offline?: boolean; onEdit?: () => void }) {
  const [editor, setEditor] = useState<Editor>(() => ({
    pair: createPair(), online: true, pending: 0, result: "Synced", replaying: false,
  }));
  const { pair, online, pending, result, replaying } = editor;
  const { maya, sam, server } = pair;

  // The timer controls packet delivery only. The transaction determines the outcome.
  useEffect(() => {
    if (!online || !pending) return;
    const timer = setTimeout(() => server.deliver(), 800);
    return () => clearTimeout(timer);
  }, [server, online, pending]);

  function track(handle: TransactionHandle, target = pair) {
    const db = target.maya.db;
    const replay = target !== pair;
    db.$flush();
    setEditor({ pair: target, online: replay || online, pending: db.$pendingCount, result: "Synced", replaying: replay });
    // $pendingCount is a snapshot. A new replay may already have replaced this client.
    function settle(result: Editor["result"]) {
      const remaining = db.$pendingCount;
      setEditor((current) => current.pair !== target ? current : {
        ...current, pending: remaining, result, replaying: false,
      });
    }
    handle.confirmed.then(() => settle("Confirmed"), () => settle("Refused"));
    onEdit?.();
  }

  function toggleNetwork() {
    maya.setOnline(!online);
    setEditor({ ...editor, online: !online });
  }

  function replayRefusal() {
    const fresh = createPair(true);
    track(fresh.maya.db.todo.get("docs")!.update({ done: true }), fresh);
  }

  const status = (
    <span className={styles.status} role="status" aria-atomic="true">
      {!online ? <WifiOff /> : pending ? <Clock /> : result === "Refused" ? <CircleAlert /> : <CircleCheck />}
      <span>{!online ? "Offline" : pending ? "Pending" : result}</span>
      {offline && <>·<span>{pending} queued</span></>}
    </span>
  );
  const undo = (
    <button type="button" className={styles.link} disabled={replaying || !maya.db.$canUndo} onClick={() => {
      const undo = maya.db.$undo();
      if (undo) track(undo.handle);
    }}>
      <Undo2 />Undo
    </button>
  );

  if (!offline) {
    return (
      <div className={styles.experiment} data-experiment="client">
        <div className={styles.window}>
          <div className={styles.bar}>
            <strong><Folder />{website.name}</strong>
            {undo}
          </div>
          <div className={styles.local}>
            <div>
              <span className={styles.label}><ListTodo />Checklist</span>
              <Rows name="Maya" db={maya.db} track={track} authors />
            </div>
            <div>
              <span className={styles.label}><PanelLeft />Sidebar</span>
              <OpenCount name="Maya" db={maya.db} />
            </div>
          </div>
          <div className={styles.foot}>
            <span><Laptop />Maya’s laptop</span>
            {status}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.experiment} data-experiment="offline">
      <div className={styles.devices}>
        <Device name="Maya" db={maya.db} action={
          <button type="button" className={styles.primary} onClick={toggleNetwork} disabled={replaying}>
            {online ? <><WifiOff />Go offline</> : <><Wifi />Reconnect</>}
          </button>
        }>
          <Rows name="Maya" db={maya.db} track={track} locked={replaying} />
          <div className={styles.foot}>{status}{undo}</div>
        </Device>
        <Device name="Sam" db={sam.db} action={<span><Wifi />Online</span>}>
          <Rows name="Sam" db={sam.db} />
          <div className={styles.foot}>
            <span><RefreshCw />{!online || pending ? "Last synced copy" : "Up to date"}</span>
          </div>
        </Device>
      </div>
      <div className={styles.refusal}>
        <button type="button" className={styles.link} onClick={replayRefusal}>
          What if the server says no?
        </button>
        <span role="status">
          {result === "Refused" && "Couldn’t save this change. The checkbox was restored."}
        </span>
      </div>
    </div>
  );
}

type SqlRun = { pair: Pair; phase: "ready" | "committed" | "maya" | "synced" | "rolled-back" };

export function SqlExperiment() {
  const [run, setRun] = useState<SqlRun>(() => ({ pair: createPair(), phase: "ready" }));
  const { pair, phase } = run;

  useEffect(() => {
    if (phase !== "committed" && phase !== "maya") return;
    // Stagger the simulated HTTP syncs. The checkboxes and counts still come
    // from client reads; no UI state stands in for receipt of a change.
    const timer = setTimeout(() => {
      if (phase === "committed") {
        pair.sam.setOnline(false);
        pair.server.deliver();
        setRun({ pair, phase: "maya" });
      } else {
        pair.sam.setOnline(true);
        setRun({ pair, phase: "synced" });
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [pair, phase]);

  function simulate(commit: boolean) {
    // Each transaction starts at the same seed. Only a commit produces a sync packet.
    const pair = createPair();
    if (commit) pair.server.serverWrite({ type: "update", model: "todo", id: "docs", data: { done: true } });
    setRun({ pair, phase: commit ? "committed" : "rolled-back" });
  }

  return (
    <div className={styles.experiment} data-experiment="sql">
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => simulate(true)}>
          <Play />Simulate SQL update
        </button>
        <button type="button" className={styles.secondary} onClick={() => simulate(false)}>
          <Undo2 />Roll back instead
        </button>
      </div>
      <div className={styles.window}>
        <div className={styles.transaction} role="status" aria-atomic="true">
          <span>
            <Database />
            {phase === "ready" ? "Ready to update" : phase === "rolled-back" ? "Rolled back · no change recorded" : "Committed · change recorded"}
          </span>
          <span>
            <RefreshCw />
            {phase === "synced" ? "Next sync · both updated" : phase === "maya" ? "Maya synced · Sam still waiting" :
              phase === "committed" ? "Waiting for next sync…" : "Both checklists unchanged"}
          </span>
        </div>
        <div className={styles.copies}>
          {(["Maya", "Sam"] as const).map((name) => {
            const db = name === "Maya" ? pair.maya.db : pair.sam.db;
            return (
              <div key={name} role="group" aria-label={name}>
                <strong>{name === "Maya" ? <Laptop /> : <Monitor />}{name}</strong>
                <Rows name={name} db={db} />
                <OpenCount name={name} db={db} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

type Fields = "different" | "same";
const mayaTitle = "Update setup docs";
const samTitle = "Update API docs";

const Outcome = live(({ pair, fields, reverse }: { pair: Pair; fields?: Fields; reverse: boolean }) => {
  if (!fields) return "Choose which fields to edit.";
  const maya = pair.maya.db.todo.get("docs")!;
  const sam = pair.sam.db.todo.get("docs")!;
  if (maya.done !== sam.done || maya.title !== sam.title) return "Waiting for both clients to sync…";
  const winner = maya.title === mayaTitle ? "Maya" : "Sam";
  return (
    <>
      <CircleCheck />
      <span className={styles.sr}>{reverse ? "Sam saved first. " : "Maya saved first. "}</span>
      {fields === "different" ? "Both edits kept" : `${winner}’s title won`}
      {" · "}Both clients agree.
    </>
  );
});

export function Conflicts() {
  const [run, setRun] = useState<{ pair: Pair; fields?: Fields; reverse: boolean }>(() => ({
    pair: createPair(), reverse: false,
  }));
  const { pair, fields, reverse } = run;
  const { maya, sam } = pair;

  function save(fields: Fields, reverse = false) {
    const pair = createPair();
    const { maya, sam, server } = pair;
    maya.db.todo.get("docs")!.update(fields === "different" ? { done: true } : { title: mayaTitle });
    sam.db.todo.get("docs")!.update({ title: samTitle });
    // Both edits are local before either is sent. Control commit order, then deliver both packets.
    const order = reverse ? [sam, maya] : [maya, sam];
    for (const client of order) client.db.$flush();
    server.deliver();
    setRun({ pair, fields, reverse });
  }

  return (
    <div className={styles.experiment} data-experiment="conflicts">
      <div className={styles.controls}>
        <div className={styles.choices} role="group" aria-label="Edits">
          <button type="button" aria-pressed={fields === "different"} onClick={() => save("different")}>Different fields</button>
          <button type="button" aria-pressed={fields === "same"} onClick={() => save("same")}>Same field</button>
        </div>
        <button type="button" className={styles.secondary} disabled={!fields} onClick={() => fields && save(fields, !reverse)}>
          <ArrowRightLeft />Reverse save order
        </button>
      </div>
      <div className={styles.devices}>
        <Device name="Maya" db={maya.db} action={fields && (reverse ? "Saved second" : "Saved first")}>
          <Rows name="Maya" db={maya.db} />
          <div className={styles.foot}>
            {fields === "same" ? `Set title to “${mayaTitle}”` : fields ? "Checked the box" : "Checks the box or edits the title"}
          </div>
        </Device>
        <Device name="Sam" db={sam.db} action={fields && (reverse ? "Saved first" : "Saved second")}>
          <Rows name="Sam" db={sam.db} />
          <div className={styles.foot}>
            {fields ? `Set title to “${samTitle}”` : "Edits the title"}
          </div>
        </Device>
      </div>
      <div className={styles.outcome} role="status" aria-atomic="true">
        <Outcome {...run} />
      </div>
    </div>
  );
}
