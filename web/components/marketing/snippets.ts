// The same strings are rendered by the landing page and compiled by docs:check.
export const snippets = [
  {
    label: "Query",
    heading: "Query without a round trip.",
    detail: "Once a row is on the device, you can filter, sort and follow relations without calling your API. TypeScript knows the fields from your schema.",
    href: "/docs/client/queries",
    link: "Reading data",
    code: `import { db } from "@/sync/db";

const openTodos = db.todo
  .where({ done: false })
  .orderBy("createdAt", "desc")
  .all;`,
  },
  {
    label: "Update",
    heading: "Show edits immediately.",
    detail: "An edit changes the local object first. clientdb sends it to your server in the background and rolls it back if the server rejects it.",
    href: "/docs/client/mutations",
    link: "Writing data",
    code: `import type { Todo } from "@/sync/db";

export function complete(todo: Todo) {
  todo.update({ done: true });
}`,
  },
  {
    label: "React",
    heading: "Keep components in sync.",
    detail: "React tracks the data you read with useLive. When a local edit or a change from the server affects the count, React renders it again. No cache keys to invalidate.",
    href: "/docs/client/reactivity",
    link: "Reactivity",
    code: `import { useLive } from "@clientdb/react";
import { db } from "@/sync/db";

export function OpenCount() {
  return useLive(() => {
    return db.todo.where({ done: false }).count;
  });
}`,
  },
  {
    label: "Permissions",
    heading: "Check access on the server.",
    detail: "Write rules against the same models you query. Here, only the author can read a todo. The server filters rows before sending them to the device and checks writes separately.",
    href: "/docs/server/permissions",
    link: "Permission rules",
    code: `import { defineModelRules } from "@clientdb/server";
import { schema } from "@/sync/schema";

export const rules = defineModelRules(schema, "todo", {
  read: (todo, $) => {
    return todo.authorId.is($.viewer.id);
  },
});`,
  },
] as const;
