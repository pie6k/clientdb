// docs:check builds the walkthrough apps from these exact files, using title as the path.
export const files = {
  generator: {
    title: "prisma/schema.prisma",
    lang: "prisma",
    folds: [["datasource db", "model Project"], ["model Todo", ""]],
    code: `generator clientdb {
  provider = "clientdb-prisma"
  output   = "../src/generated/clientdb"
}

datasource db {
  provider = "postgresql"
}

model Project {
  id       String  @id
  name     String
  isPublic Boolean
  todos    Todo[]
}

model Todo {
  id        String    @id
  title     String
  done      Boolean   @default(false)
  projectId String
  project   Project   @relation(fields: [projectId], references: [id])
  comments  Comment[]
}

model Comment {
  id     String @id
  body   String
  todoId String
  todo   Todo   @relation(fields: [todoId], references: [id])
}

// Permissions need a viewer model, even for session-only claims.
model Viewer {
  id String @id
}`,
  },
  prisma: {
    title: "src/sync/schema.ts",
    lang: "ts",
    code: `import { fromPrisma } from "@clientdb/prisma";
import { prismaModels } from "@/generated/clientdb";

export const schema = fromPrisma(prismaModels, {
  sync: ["Project", "Todo", "Comment", "Viewer"],
  viewer: "Viewer",
  models: {
    Project: { load: "eager" },
    Todo: { load: "eager" },
    Comment: { load: "lazy" },
  },
});`,
  },
  pull: {
    title: "Terminal",
    lang: "bash",
    code: `npx prisma db pull
npx prisma generate`,
  },
  native: {
    title: "src/sync/schema.ts",
    lang: "ts",
    code: `import { createSchema, model, t } from "@clientdb/schema";

const project = model({
  name: t.string(),
  isPublic: t.boolean(),
}, { load: "eager" });

const todo = model({
  title: t.string(),
  done: t.boolean().default(false),
  projectId: t.string(),
}, { load: "eager" });

export const schema = createSchema({ project, todo });`,
  },
  relations: {
    title: "src/sync/schema.ts",
    lang: "ts",
    folds: [["const comment =", ""]],
    code: `import { createSchema, model, t } from "@clientdb/schema";

const project = model({
  name: t.string(),
  isPublic: t.boolean(),
}, { load: "eager" });

const todo = model({
  title: t.string(),
  done: t.boolean().default(false),
  project: t.belongsTo("project", { inverse: "todos" }),
}, { load: "eager" });

const comment = model({
  body: t.string(),
  todo: t.belongsTo("todo", { inverse: "comments" }),
}, { load: "lazy" });

// Permissions need a viewer model, even for session-only claims.
const viewer = model({});
export const schema = createSchema(
  { project, todo, comment, viewer },
  { viewer: "viewer" },
);`,
  },
  read: {
    title: "src/sync/permissions/read.ts",
    lang: "ts",
    folds: [["import { declareClaim", "export const admin"]],
    code: `import { declareClaim } from "@clientdb/schema";
import { defineRule } from "@clientdb/server";
import { schema } from "@/sync/schema";

export const admin = declareClaim("admin");

export const canReadProject = defineRule(
  schema, "project", (project, $) => {
    const shared = $.and($.authenticated, project.isPublic);
    return $.or(shared, $.claim(admin));
  },
);`,
  },
  write: {
    title: "src/sync/permissions/project.ts",
    lang: "ts",
    folds: [["import { defineModelRules", "export const projectRules"]],
    code: `import { defineModelRules } from "@clientdb/server";
import { schema } from "@/sync/schema";
import { admin, canReadProject } from "./read";

export const projectRules = defineModelRules(schema, "project", {
  read: canReadProject,
  update: {
    when: (_, $) => $.claim(admin),
    fields: ["name"],
  },
});`,
  },
  permissions: {
    title: "src/sync/permissions/index.ts",
    lang: "ts",
    folds: [["import { defineModelRules", "export const permissions"], ['  defineModelRules(schema, "comment"', "]);"]],
    code: `import { defineModelRules, definePermissions } from "@clientdb/server";
import { schema } from "@/sync/schema";
import { projectRules } from "./project";

export const permissions = definePermissions(schema, [
  projectRules,
  defineModelRules(schema, "todo", {
    read: (todo, $) => $.canRead(todo.project),
    update: {
      when: (todo, $) => $.canRead(todo.project),
      fields: ["title", "done"],
    },
  }),
  defineModelRules(schema, "comment", {
    read: (comment, $) => $.canRead(comment.todo),
  }),
  defineModelRules(schema, "viewer", {
    read: (viewer, $) => viewer.id.is($.viewer.id),
  }),
]);`,
  },
  route: {
    title: "src/app/api/sync/[...path]/route.ts",
    lang: "ts",
    code: `import { clientdbHandler } from "@clientdb/server/next";
import { getSession } from "@/auth";
import { engine } from "@/sync/engine";
import { admin } from "@/sync/permissions/read";

export const { GET, POST } = clientdbHandler(engine, {
  session: async (request) => {
    const session = await getSession(request);
    if (!session) return null;
    return { viewer: session.userId, claims: [admin(session.admin)] };
  },
});`,
  },
  engine: {
    title: "src/sync/engine.ts",
    lang: "ts",
    code: `import { createEngine } from "@clientdb/server";
import { permissions } from "@/sync/permissions";

export const engine = createEngine({ permissions });`,
  },
  node: {
    title: "src/server.ts",
    lang: "ts",
    folds: [["import { createServer", "export const sync"]],
    code: `import { createServer } from "node:http";
import { createSyncServer } from "@clientdb/server";
import { getSession } from "@/auth";
import { engine } from "@/sync/engine";
import { admin } from "@/sync/permissions/read";

export const sync = createSyncServer(engine, {
  session: async (request) => {
    const session = await getSession(request);
    if (!session) return null;
    return { viewer: session.userId, claims: [admin(session.admin)] };
  },
});

// Forward /api/sync and upgrades to this process.
export const server = createServer();
sync.attach(server);
server.listen(Number(process.env.PORT ?? 3001));`,
  },
  db: {
    title: "src/sync/db.ts",
    lang: "ts",
    code: `"use client";
import { createDatabaseClient } from "@clientdb/client";
import { schema } from "@/sync/schema";

export const db = createDatabaseClient({
  schema,
});`,
  },
  liveDb: {
    title: "src/sync/db.ts",
    lang: "ts",
    code: `"use client";
import { createDatabaseClient } from "@clientdb/client";
import { schema } from "@/sync/schema";

export const db = createDatabaseClient({
  schema,
  live: true,
});`,
  },
  projects: {
    title: "src/projects.tsx",
    lang: "tsx",
    code: `"use client";
import { useLive } from "@clientdb/react";
import { db } from "@/sync/db";

export function Projects() {
  return useLive(() => (
    <ul>
      {db.project.all.map((project) => (
        <li key={project.id}>{project.name}</li>
      ))}
    </ul>
  ));
}`,
  },
  update: {
    title: "src/update.ts",
    lang: "ts",
    code: `import type { ClientDb } from "@clientdb/client";
import type { schema } from "@/sync/schema";

export function renameWebsite(db: ClientDb<typeof schema>) {
  const project = db.project.get("site");
  if (!project) throw new Error("Website not loaded");
  return project.update({ name: "Website v2" }).confirmed;
}`,
  },
  sql: {
    title: "complete.sql",
    lang: "sql",
    code: `UPDATE "Todo"
SET done = true
WHERE id = 'docs';`,
  },
  trigger: {
    title: "Generated trigger · excerpt",
    lang: "sql",
    code: `CREATE TRIGGER clientdb_capture_update
AFTER UPDATE ON "Todo"
REFERENCING OLD TABLE AS clientdb_old
            NEW TABLE AS clientdb_new
FOR EACH STATEMENT EXECUTE FUNCTION
  clientdb.capture_887730cd('3:4bb06d0a');`,
  },
  lazy: {
    title: "src/thread.ts",
    lang: "ts",
    code: `import type { EntitiesOf } from "@clientdb/client";
import type { schema } from "@/sync/schema";

type Todo = EntitiesOf<typeof schema>["Todo"];

export async function openThread(todo: Todo) {
  const comments = todo.comments;
  await comments.preload();
  return comments.all;
}`,
  },
} as const satisfies Record<string, {
  title: string;
  code: string;
  lang?: "ts" | "tsx" | "prisma" | "sql" | "bash";
  // Collapse complete blocks, from the first prefix up to (but not including)
  // the second prefix. An empty end means the remainder of the file.
  folds?: [string, string][];
}>;

export const landingCode = Object.values(files).map((file) => file.code);
