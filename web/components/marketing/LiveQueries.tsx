"use client";

import { createTestClient } from "@clientdb/client/testing";
import { live, useLive } from "@clientdb/react";
import { createSchema, model, t } from "@clientdb/schema";
import { Check, Undo2, Wifi, WifiOff } from "lucide-react";
import { useState } from "react";
import styles from "./Guide.module.css";

const schema = createSchema({
  todo: model({ title: t.string(), done: t.boolean() }, { load: "eager" }),
});

function createPair() {
  const device = createTestClient(schema, {
    seed: {
      todo: [
        { id: "1", title: "Run tests", done: true },
        { id: "2", title: "Update docs", done: false },
        { id: "3", title: "Publish package", done: false },
      ],
    },
    latencyMs: 200,
  });
  const peer = createTestClient(schema, { server: device.server });
  return { device, peer };
}

type Database = ReturnType<typeof createPair>["device"]["db"];

function OpenCount({ db, label }: { db: Database; label: string }) {
  const count = useLive(() => {
    return db.todo.where({ done: false }).count;
  });
  return (
    <div>
      {label}
      <strong>{count} open</strong>
    </div>
  );
}

type RowProps = { db: Database; online: boolean; track: (confirmation?: Promise<void>) => void };

const Rows = live(({ db, online, track }: RowProps) => {
  return (
    <>
      <div className={styles.toolbar}>
        <strong>{online ? "Todos" : "This device is offline"}</strong>
        <button type="button" disabled={!db.$canUndo} onClick={() => track(db.$undo()?.handle.confirmed)}>
          <Undo2 />Undo
        </button>
      </div>
      {db.todo.orderBy("id").all.map((todo) => (
        <label key={todo.id}>
          <input
            type="checkbox"
            checked={todo.done}
            onChange={() => track(todo.update({ done: !todo.done }).confirmed)}
          />
          <Check aria-hidden="true" />
          <span>{todo.title}</span>
        </label>
      ))}
    </>
  );
});

export function LiveQueries() {
  const [{ device, peer }] = useState(createPair);
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);

  // $pendingCount is a snapshot, unlike the reactive queries above.
  function track(confirmation?: Promise<void>) {
    const refresh = () => setPending(device.db.$pendingCount);
    refresh();
    confirmation?.then(refresh, refresh);
  }

  return (
    <figure className={styles.live}>
      <div className={styles.client}>
        <Rows db={device.db} online={online} track={track} />
        <div className={styles.counts} role="status" aria-atomic="true">
          <OpenCount db={device.db} label="This device" />
          <span data-connected={online}>
            {online ? <Wifi /> : <WifiOff />}
            {pending ? `${pending} queued` : online ? "Synced" : "Offline"}
          </span>
          <OpenCount db={peer.db} label="Other device" />
        </div>
      </div>
      <figcaption>
        <span>Two clientdb clients, one in-memory server. The connection is simulated.</span>
        <button type="button" onClick={() => {
          device.setOnline(!online);
          setOnline(!online);
        }}>
          {online ? "Go offline" : "Reconnect"}
        </button>
      </figcaption>
    </figure>
  );
}
