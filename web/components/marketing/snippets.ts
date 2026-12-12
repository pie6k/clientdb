/** Excerpts from the projects and todos app. Each file is checked by yarn docs:check. */
export const SNIPPETS = {
  view: {
    label: "The checkbox and open count",
    detail: "In React, live() updates each component when the data it reads changes.",
    title: "src/app/Tasks.tsx",
    lang: "tsx",
    code: `
"use client";

import { live } from "@clientdb/react";
import { db, type Todo } from "@/sync/db";

export const OpenCount = live(() => {
  const open = db.todo.where({ done: false }).count;
  return <span>{open} open</span>;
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
  schema: {
    label: "Which data to load",
    detail: "Choose from your Prisma models. Load tasks up front and comments on demand.",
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
    label: "Who can see each task",
    detail: "Define access to tasks once. Here, only admins can see private tasks.",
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
    label: "One route for the whole checklist",
    detail: "Use your existing sign-in. One Next.js route checks the rules for every read and write.",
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
    label: "The copy in the browser",
    detail: "IndexedDB keeps tasks and unsent edits on the device, even if the tab closes.",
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
};
