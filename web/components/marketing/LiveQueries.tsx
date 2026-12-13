"use client";

import type { TransactionHandle } from "@clientdb/client";
import { createTestClient, LoopbackServer } from "@clientdb/client/testing";
import { live, useLive } from "@clientdb/react";
import {
  ArrowRightLeft, Check, CircleAlert, CircleCheck, Clock, Database, Folder, Laptop,
  ListTodo, Monitor, PanelLeft, Play, RefreshCw, RotateCcw, Undo2, Wifi, WifiOff,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { checklistSchema, seed, website } from "./experimentData";
import styles from "./Experiments.module.css";

const schema = checklistSchema("lazy");

function createPair() {
  const policy = { refuse: false };
  const server = new LoopbackServer(schema, {
    mode: "manual",
    validate: () => policy.refuse ? { code: "Forbidden", message: "Edit refused" } : null,
  });
  for (const [model, rows] of Object.entries(seed)) server.seed(model, rows);
  const maya = createTestClient(schema, { server, viewer: { model: "user", id: "maya" } });
  const sam = createTestClient(schema, { server, viewer: { model: "user", id: "sam" } });
  return { server, maya, sam, policy };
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

  function track(handle: TransactionHandle) {
    const db = maya.db;
    db.$flush();
    setEditor({ ...editor, pending: db.$pendingCount, result: "Synced" });
    function settle(result: Editor["result"]) {
      const remaining = db.$pendingCount;
      setEditor((current) => ({
        ...current, pending: remaining, result, replaying: false,
      }));
    }
    handle.confirmed.then(() => settle("Confirmed"), () => settle("Refused"));
    onEdit?.();
  }

  function toggleNetwork() {
    maya.setOnline(!online);
    setEditor({ ...editor, online: !online });
  }

  function replayRefusal() {
    // Reject the actual outbox on reconnect. With no queued work, try one
    // fresh edit against the last confirmed copy, never reset either client.
    pair.policy.refuse = true;
    try {
      maya.setOnline(true);
      if (!pending) {
        const docs = maya.db.todo.get("docs")!;
        track(docs.update({ done: !docs.done }));
      }
      setEditor((current) => ({ ...current, online: true, replaying: true }));
    } finally {
      // Loopback validation runs synchronously on send; delivery is delayed.
      pair.policy.refuse = false;
    }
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
          <button type="button" className={styles.primary} onClick={toggleNetwork} disabled={online && pending > 0}>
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
        <button type="button" className={styles.link} onClick={replayRefusal} disabled={online && pending > 0}>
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
          <RotateCcw />Replay without committing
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
              phase === "committed" ? "Waiting for next sync…" : phase === "rolled-back" ? "Fresh run · both lists stay at 2 open" : "Both checklists unchanged"}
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

function save(fields: Fields, reverse = false) {
  const pair = createPair();
  const { maya, sam, server } = pair;
  maya.db.todo.get("docs")!.update(fields === "different" ? { done: true } : { title: mayaTitle });
  sam.db.todo.get("docs")!.update({ title: samTitle });
  // Both edits are local before either is sent. Control commit order, then deliver both packets.
  const order = reverse ? [sam, maya] : [maya, sam];
  for (const client of order) client.db.$flush();
  server.deliver();
  return { pair, fields, reverse };
}

const Outcome = live(({ pair, fields, reverse }: ReturnType<typeof save>) => {
  const maya = pair.maya.db.todo.get("docs")!;
  const sam = pair.sam.db.todo.get("docs")!;
  if (maya.done !== sam.done || maya.title !== sam.title) return "Waiting for both clients to sync…";
  const winner = maya.title === mayaTitle ? "Maya" : "Sam";
  return (
    <>
      <CircleCheck />
      <span className={styles.sr}>{reverse ? "Sam saved first. " : "Maya saved first. "}</span>
      {fields === "different" ? "Both edits kept · Both clients agree." : `${winner}’s title won · Saved last on the server.`}
      {fields === "same" && <span className={styles.sr}>Both clients agree. Device clocks don’t decide.</span>}
    </>
  );
});

export function Conflicts() {
  const [run, setRun] = useState(() => save("different"));
  const { pair, fields, reverse } = run;
  const { maya, sam } = pair;

  return (
    <div className={styles.experiment} data-experiment="conflicts">
      <div className={styles.controls}>
        <div className={styles.choices} role="group" aria-label="Edits">
          <button type="button" aria-pressed={fields === "different"} onClick={() => setRun(save("different"))}>Different fields</button>
          <button type="button" aria-pressed={fields === "same"} onClick={() => setRun(save("same"))}>Same field</button>
        </div>
        <button type="button" className={styles.secondary} onClick={() => setRun(save(fields, !reverse))}>
          <ArrowRightLeft />Reverse save order
        </button>
      </div>
      <div className={styles.outcome} role="status" aria-atomic="true">
        <Outcome {...run} />
      </div>
      <div className={styles.devices}>
        <Device name="Maya" db={maya.db} action={<span>{reverse ? "Saved second" : "Saved first"}</span>}>
          <Rows name="Maya" db={maya.db} />
          <div className={styles.foot}>
            {fields === "same" ? `Set title to “${mayaTitle}”` : "Checked the box"}
          </div>
        </Device>
        <Device name="Sam" db={sam.db} action={<span>{reverse ? "Saved first" : "Saved second"}</span>}>
          <Rows name="Sam" db={sam.db} />
          <div className={styles.foot}>
            Set title to “{samTitle}”
          </div>
        </Device>
      </div>
    </div>
  );
}
