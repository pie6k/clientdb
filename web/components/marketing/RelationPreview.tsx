"use client";

import { createDatabaseClient, type SyncAction } from "@clientdb/client";
import { live } from "@clientdb/react";
import { createSchema, model, t } from "@clientdb/schema";
import { MessageSquare, RotateCcw } from "lucide-react";
import { useState } from "react";
import styles from "./Guide.module.css";

const schema = createSchema({
  project: model({ name: t.string() }, { load: "eager" }),
  user: model({ name: t.string() }, { load: "eager" }),
  todo: model({
    title: t.string(),
    project: t.belongsTo("project", { inverse: "todos" }),
    author: t.belongsTo("user", { inverse: "todos" }),
  }, { load: "eager" }),
  comment: model({
    todo: t.belongsTo("todo", { inverse: "comments" }),
    body: t.string(),
    createdAt: t.number(),
  }),
});

// Only the server is simulated. Count loader calls, not clicks or returned rows.
function createDemo(onRequest: () => void) {
  const threads: Record<string, string[]> = {
    docs: ["Add the new examples.", "Done. Ready for review."],
    release: ["Tests passed on both platforms."],
  };
  const db = createDatabaseClient({
    schema,
    network: false,
    loader: async (loads) => {
      onRequest();
      await new Promise((resolve) => setTimeout(resolve, 650));
      const actions = loads.flatMap(({ model, field, key }) => {
        if (model !== "comment" || field !== "todoId") return [];
        return (threads[String(key)] ?? []).map((body, index): SyncAction => {
          const id = `${key}-${index}`;
          return { type: "upsert", model, id, stamp: 1, row: [id, key, body, index] };
        });
      });
      return { actions, covered: [], stamp: 1, tokens: [], planHash: "" };
    },
  });
  db.$ingest("project", [["site", "Website"], ["sdk", "SDK"]]);
  db.$ingest("user", [["1", "Maya"], ["2", "Sam"]]);
  db.$ingest("todo", [["docs", "Update docs", "site", "1"], ["release", "Publish package", "sdk", "2"]]);
  return db;
}

export const RelationPreview = live(() => {
  const [requests, setRequests] = useState(0);
  const countRequest = () => setRequests((total) => total + 1);
  const [db, setDb] = useState(() => createDemo(countRequest));
  const [selected, setSelected] = useState<{ id: string; local: boolean } | null>(null);
  const current = selected && db.todo.get(selected.id);
  const comments = current?.comments.orderBy("createdAt").all;

  let message = requests ? "Open the same thread again to check the counter." : "The project and author names are already on this device.";
  if (current) {
    const source = selected?.local ? "Read locally" : "Loaded on demand";
    message = current.comments.isLoading ? `Loading comments on “${current.title}”…` : `${source} · ${current.title}`;
  }

  return (
    <figure className={styles.relations}>
      <div className={styles.client}>
        <div className={styles.toolbar}>
          <strong>Todos</strong>
          <button type="button" disabled={!requests} onClick={() => {
            setSelected(null);
            setRequests(0);
            setDb(createDemo(countRequest));
          }}>
            <RotateCcw />Reset
          </button>
        </div>
        {db.todo.orderBy("id").all.map((todo) => (
          <div key={todo.id} className={styles.todo}>
            <div>
              <strong>{todo.title}</strong>
              <span>{todo.project.name} · by {todo.author.name}</span>
            </div>
            <button
              type="button"
              aria-label={`Comments on ${todo.title}`}
              aria-expanded={selected?.id === todo.id}
              aria-controls="thread"
              onClick={() => {
                setSelected(selected?.id === todo.id ? null : {
                  id: todo.id,
                  local: todo.comments.status === "complete",
                });
              }}
            >
              <MessageSquare />Comments
            </button>
          </div>
        ))}
        <div className={styles.trace} role="status" aria-atomic="true">
          <strong>{requests} {requests === 1 ? "request" : "requests"} after initial sync</strong>
          <div id="thread">
            <span>{message}</span>
            {comments && !current?.comments.isLoading && (
              <ul>{comments.map((comment) => <li key={comment.id}>{comment.body}</li>)}</ul>
            )}
          </div>
        </div>
      </div>
      <figcaption>Open both threads, then revisit the first. The counter tracks requests to a simulated server.</figcaption>
    </figure>
  );
});
