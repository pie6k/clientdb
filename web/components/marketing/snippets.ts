/** Excerpts from the projects and todos app. Each file is checked by yarn docs:check. */
export const SNIPPETS = {
  schema: {
    label: "Choose what loads up front",
    detail: "Start with your Prisma models. Load tasks when the app opens and comments on demand.",
    title: "src/sync/schema.ts",
    lang: "ts",
    code: `
import { fromPrisma } from "@clientdb/prisma";
import { prismaModels } from "@/generated/clientdb";

export const schema = fromPrisma(prismaModels, {
  omit: { User: ["passwordHash"] },
  models: {
    User: { load: "eager" },
    Project: { load: "eager" },
    Member: { load: "eager" },
    Todo: { load: "eager" },
  },
});`,
  },
  permissions: {
    label: "Set permissions once",
    detail: "Here, project members see shared tasks. Admins can also see private ones.",
    title: "src/sync/permissions/todo.ts",
    lang: "ts",
    code: `
import { defineModelRules } from "@clientdb/server";
import { schema } from "../schema";
import { isAdmin, isMember } from "./project";

export const todoRules = defineModelRules(schema, "todo", {
  read: (todo, $) => {
    return $.anyOf({
      shared: [isMember(todo.project), todo.isPrivate.is(false)],
      admin: isAdmin(todo.project),
    });
  },
  update: {
    when: (todo) => {
      return isMember(todo.project);
    },
    fields: ["done"],
  },
});`,
  },
  route: {
    label: "Add one sync route",
    detail: "Use your existing sign-in. The server checks permissions before it sends rows or accepts changes.",
    title: "src/app/api/sync/[...path]/route.ts",
    lang: "ts",
    code: `
import { createEngine } from "@clientdb/server";
import { clientdbHandler } from "@clientdb/server/next";
import { getSession } from "@/lib/auth";
import { permissions } from "@/sync/permissions";

const engine = createEngine({ permissions });

export const { GET, POST } = clientdbHandler(engine, {
  session: async (request) => {
    const session = await getSession(request);
    if (!session) return null;
    return { viewer: session.userId };
  },
});`,
  },
  client: {
    label: "Keep a copy in the browser",
    detail: "IndexedDB keeps the rows and pending edits on the device, even if the tab closes.",
    title: "src/sync/db.ts",
    lang: "ts",
    code: `
"use client";

import {
  createDatabaseClient, indexedDb, type EntitiesOf,
} from "@clientdb/client";
import { schema } from "./schema";

export const db = createDatabaseClient({
  schema,
  storage: indexedDb(),
});

export type Todo = EntitiesOf<typeof schema>["Todo"];`,
  },
  view: {
    label: "Read and write in React",
    detail: "Check off a task. Both components update from the same local data while the change syncs.",
    title: "src/app/Tasks.tsx",
    lang: "tsx",
    code: `
"use client";

import { live } from "@clientdb/react";
import { db, type Todo } from "@/sync/db";

export const OpenCount = live(() => {
  return <span>{db.todo.where({ done: false }).count}</span>;
});

export const Task = live(({ todo }: { todo: Todo }) => {
  function toggle() {
    todo.update({ done: !todo.done });
  }

  return (
    <label>
      <input type="checkbox" checked={todo.done} onChange={toggle} />
      {todo.title}
    </label>
  );
});`,
  },
};
