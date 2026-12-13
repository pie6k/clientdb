"use client";

import { createDatabaseClient, type RowData, type SyncAction } from "@clientdb/client";
import { live } from "@clientdb/react";
import { ArrowDownToLine, MessageSquare, X } from "lucide-react";
import { useId, useState } from "react";
import { checklistSchema, seed, website } from "./experimentData";
import styles from "./Experiments.module.css";

type Mode = "lazy" | "eager";

const comments = [
  { id: "a", todoId: "docs", body: "Add the new examples." },
  { id: "b", todoId: "docs", body: "Done. Ready for review." },
  { id: "c", todoId: "release", body: "Tests passed on both platforms." },
];

function createDemo(mode: Mode, onRequest: () => void) {
  const schema = checklistSchema(mode);
  function row(model: keyof typeof schema.meta, data: RowData) {
    return schema.meta[model].fieldNames.map((field) => data[field]);
  }

  const db = createDatabaseClient({
    schema,
    network: false,
    // Measure requests at the loader boundary, including any batching by the client.
    loader: async (loads) => {
      onRequest();
      await new Promise((resolve) => setTimeout(resolve, 650));
      const actions = loads.flatMap(({ model, field, key }) => {
        if (model !== "comment" || field !== "todoId") return [];
        return comments
          .filter((comment) => comment.todoId === key)
          .map((comment): SyncAction => ({
            type: "upsert", model, id: comment.id, stamp: 1, row: row("comment", comment),
          }));
      });
      return { actions, covered: [], stamp: 1, tokens: [], planHash: "" };
    },
  });
  for (const model of ["project", "user", "member", "todo"] as const) {
    db.$ingest(model, seed[model].map((data) => row(model, data)));
  }
  if (mode === "eager") db.$ingest("comment", comments.map((data) => row("comment", data)));
  return db;
}

const Threads = live(({ mode }: { mode: Mode }) => {
  const threadId = useId();
  const [requests, setRequests] = useState(0);
  const [db] = useState(() => createDemo(mode, () => setRequests((total) => total + 1)));
  const [selected, setSelected] = useState<{ id: string; local: boolean } | null>(null);
  const current = selected && db.todo.get(selected.id);
  // Reading .all starts a lazy load. Never present a partial result as an empty thread.
  const thread = current?.comments.orderBy("id").all;
  const ready = current?.comments.status === "complete";

  return (
    <div className={styles.window}>
      {db.todo.where({ projectId: website.id }).orderBy("id").all.map((todo) => {
        const open = selected?.id === todo.id;
        const action = open ? "Close comments" : "Open comments";
        return (
          <div key={todo.id} className={styles.task}>
            <div>
              <strong>{todo.title}</strong>
              <span>{todo.project.name} · by {todo.author?.name}</span>
            </div>
            <button
              type="button"
              className={styles.link}
              aria-label={`${action} on ${todo.title}`}
              aria-expanded={open}
              aria-controls={threadId}
              onClick={() => {
                setSelected(open ? null : { id: todo.id, local: todo.comments.status === "complete" });
              }}
            >
              {open ? <X /> : <MessageSquare />}{action}
            </button>
          </div>
        );
      })}
      <div className={styles.trace} role="status" aria-atomic="true">
        <strong><ArrowDownToLine />Requests after startup: {requests}</strong>
        <div id={threadId}>
          {!current ? (
            mode === "eager" ? "All three comments loaded at startup." : "Each thread loads the first time you open it."
          ) : !ready ? "Loading…" : (
            <>
              <span>{selected?.local ? "Read locally" : "Loaded on demand"} · {current.title}</span>
              <ul>{thread?.map((comment) => <li key={comment.id}>{comment.body}</li>)}</ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
});

export function RelationPreview({ onModeChange }: { onModeChange?: (mode: Mode) => void }) {
  const name = useId();
  const [mode, setMode] = useState<Mode>("lazy");
  return (
    <div className={styles.experiment} data-experiment="loading">
      <fieldset className={styles.modes} aria-label="Comments">
        <span aria-hidden="true">Comments:</span>
        <div className={styles.choices}>
          {(["lazy", "eager"] as const).map((value) => (
            <label key={value}>
              <input type="radio" name={name} checked={mode === value} onChange={() => {
                setMode(value);
                onModeChange?.(value);
              }} />
              {value === "lazy" ? "On demand" : "Up front"}
            </label>
          ))}
        </div>
      </fieldset>
      {/* Switching modes replaces the client and counter together, even mid-request. */}
      <Threads key={mode} mode={mode} />
    </div>
  );
}
