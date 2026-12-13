// docs:check builds the walkthrough apps from these exact files, using title as the path.
export const files = {
  prisma: {
    title: "src/sync/schema.ts",
    lang: "ts",
    folds: [["    Project:", "    Comment:"]],
    code: `import { fromPrisma } from "@clientdb/prisma";
import { prismaModels } from "@/generated/clientdb";

export const schema = fromPrisma(prismaModels, {
  sync: ["Todo", "Project", "User", "Member", "Comment"],
  omit: { User: ["passwordHash", "email"] },
  models: {
    Project: {
      load: "eager",
      restricted: ["inviteCode"],
    },
    User: { load: "eager" },
    Member: {
      load: "eager",
      relations: { user: { mayBeUnreadable: true } },
    },
    Todo: {
      load: "eager",
      relations: { author: { mayBeUnreadable: true } },
    },
    Comment: { load: "lazy" },
  },
});`,
  },
  generator: {
    title: "prisma/schema.prisma",
    lang: "prisma",
    folds: [["datasource db", "model Todo"], ["model Comment", ""]],
    code: `generator clientdb {
  provider = "clientdb-prisma"
  output   = "../src/generated/clientdb"
}

datasource db {
  provider = "postgresql"
}

model Project {
  id         String   @id
  name       String
  inviteCode String?
  members    Member[]
  todos      Todo[]
}

model User {
  id           String   @id
  name         String
  email        String   @unique
  passwordHash String
  memberships  Member[]
  todos        Todo[]
}

model Member {
  id        String  @id
  role      String
  userId    String
  projectId String
  user      User    @relation(fields: [userId], references: [id])
  project   Project @relation(fields: [projectId], references: [id])

  @@unique([projectId, userId])
}

model Todo {
  id        String    @id
  title     String
  done      Boolean   @default(false)
  projectId String
  authorId  String
  project   Project   @relation(fields: [projectId], references: [id])
  author    User      @relation(fields: [authorId], references: [id])
  comments  Comment[]
}

model Comment {
  id     String @id
  body   String
  todoId String
  todo   Todo   @relation(fields: [todoId], references: [id])
}`,
  },
  native: {
    title: "src/sync/schema.ts",
    lang: "ts",
    folds: [["const user =", "const todo ="], ["const comment =", "export const schema"]],
    code: `import { createSchema, model, t } from "@clientdb/schema";

const user = model(
  { name: t.string() },
  { load: "eager" },
);

const project = model({
  name: t.string(),
  inviteCode: t.string().nullable().restricted(),
}, { load: "eager" });

const member = model({
  role: t.string(),
  user: t.belongsTo("user", { inverse: "memberships" })
    .mayBeUnreadable(),
  project: t.belongsTo("project", { inverse: "members" }),
}, {
  load: "eager",
  unique: [["projectId", "userId"]],
});

const todo = model({
  title: t.string(),
  done: t.boolean().default(false),
  project: t.belongsTo("project", { inverse: "todos" }),
  author: t.belongsTo("user", { inverse: "todos" })
    .mayBeUnreadable(),
}, { load: "eager" });

const comment = model({
  body: t.string(),
  todo: t.belongsTo("todo", { inverse: "comments" }),
}, { load: "lazy" });

export const schema = createSchema({
  user, project, member, todo, comment,
});`,
  },
  mapping: {
    title: "src/sync/engine.ts",
    lang: "ts",
    folds: [["function column", "const tables"], ["    project: table", "  },"]],
    code: `import { createEngine } from "@clientdb/server";
import { ExternalTables } from "@clientdb/server";
import type { ExternalModel } from "@clientdb/server";
import { permissions } from "@/sync/permissions";
import { schema } from "@/sync/schema";

function column(column: string, sqlType = "text") {
  return { column, sqlType, conversion: "plain" } as const;
}

function table(
  table: string,
  fields: ExternalModel["columns"],
): ExternalModel {
  return {
    table,
    key: ["id"],
    updatedAt: [],
    columns: { id: column("id"), ...fields },
  };
}

const tables = new ExternalTables(schema, {
  models: {
    todo: table("Todo", {
      title: column("title"),
      done: column("done", "boolean"),
      projectId: column("projectId"),
      authorId: column("authorId"),
    }),
    project: table("Project", {
      name: column("name"),
      inviteCode: column("inviteCode"),
    }),
    user: table("User", { name: column("name") }),
    member: table("Member", {
      role: column("role"),
      userId: column("userId"),
      projectId: column("projectId"),
    }),
    comment: table("Comment", {
      body: column("body"),
      todoId: column("todoId"),
    }),
  },
});

export const engine = createEngine({
  permissions, tables,
});`,
  },
  relations: {
    title: "src/relations.ts",
    lang: "ts",
    code: `import type { Project, Todo } from "@/sync/types";

export function byline(todo: Todo) {
  return {
    project: todo.project.name,
    author: todo.author?.name ?? "Former member",
  };
}

export function tasks(project: Project) {
  return project.todos.all;
}`,
  },
  helper: {
    title: "src/sync/permissions/member.ts",
    lang: "ts",
    code: `import { defineRule } from "@clientdb/server";
import { schema } from "@/sync/schema";

export const isMember = defineRule(
  schema, "project", (project, $) => {
    return project.members.some((member) => {
      return member.userId.is($.viewer.id);
    });
  },
);`,
  },
  compose: {
    title: "src/sync/permissions/project.ts",
    lang: "ts",
    folds: [["export const projectRules", ""]],
    code: `import { defineModelRules } from "@clientdb/server";
import { defineRule } from "@clientdb/server";
import { schema } from "@/sync/schema";
import { isMember } from "./member";

const isAdmin = defineRule(
  schema, "project", (project, $) => {
    return project.members.some((member) => {
      return $.and(
        member.userId.is($.viewer.id),
        member.role.is("admin"),
      );
    });
  },
);

export const projectRules = defineModelRules(
  schema, "project", {
    read: {
      when: isMember,
      fields: { inviteCode: isAdmin },
    },
  },
);`,
  },
  types: {
    title: "src/sync/types.ts",
    lang: "ts",
    code: `import type { EntitiesOf } from "@clientdb/client";
import type { schema } from "@/sync/schema";

type Entities = EntitiesOf<typeof schema>;
export type Project = Entities["Project"];
export type Todo = Entities["Todo"];

export function details(todo: Todo) {
  return {
    title: todo.title,
    done: todo.done,
    projectId: todo.projectId,
  };
}`,
  },
  todoRules: {
    title: "src/sync/permissions/todo.ts",
    lang: "ts",
    code: `import { defineModelRules } from "@clientdb/server";
import { schema } from "@/sync/schema";
import { isMember } from "./member";

export const todoRules = defineModelRules(
  schema, "todo", {
    read: (todo) => {
      return isMember(todo.project);
    },
    update: {
      when: (todo) => {
        return isMember(todo.project);
      },
      fields: ["title", "done"],
    },
  },
);`,
  },
  finalRules: {
    title: "src/sync/permissions/index.ts",
    lang: "ts",
    folds: [['  defineModelRules(schema, "member"', '  defineModelRules(schema, "comment"']],
    code: `import { defineModelRules } from "@clientdb/server";
import { definePermissions } from "@clientdb/server";
import { schema } from "@/sync/schema";
import { isMember } from "./member";
import { projectRules } from "./project";
import { todoRules } from "./todo";

export const permissions = definePermissions(schema, [
  projectRules,
  todoRules,
  defineModelRules(schema, "member", {
    read: (member) => {
      return isMember(member.project);
    },
  }),
  defineModelRules(schema, "user", {
    read: (user) => {
      return user.memberships.some((membership) => {
        return isMember(membership.project);
      });
    },
  }),
  defineModelRules(schema, "comment", {
    read: (comment, $) => {
      return $.canRead(comment.todo);
    },
  }),
]);`,
  },
  engine: {
    title: "src/sync/engine.ts",
    lang: "ts",
    code: `import { createEngine } from "@clientdb/server";
import { permissions } from "@/sync/permissions";

export const engine = createEngine({ permissions });`,
  },
  route: {
    title: "src/app/api/sync/[...path]/route.ts",
    lang: "ts",
    code: `import { clientdbHandler } from "@clientdb/server/next";
import { engine } from "@/sync/engine";
import { getSession } from "@/auth";

export const { GET, POST } = clientdbHandler(engine, {
  session: async (request) => {
    const session = await getSession(request);
    if (!session) return null;
    return { viewer: session.userId };
  },
});`,
  },
  node: {
    title: "src/server.ts",
    lang: "ts",
    code: `import { createServer } from "node:http";
import { createSyncServer } from "@clientdb/server";
import { engine } from "@/sync/engine";
import { getSession } from "@/auth";

export const sync = createSyncServer(engine, {
  session: async (request) => {
    const session = await getSession(request);
    if (!session) return null;
    return { viewer: session.userId };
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
  checklist: {
    title: "src/checklist.tsx",
    lang: "tsx",
    folds: [["type RowProps", "export function OpenCount"]],
    code: `"use client";
import { live, useLive } from "@clientdb/react";
import { db } from "@/sync/db";
import type { Todo } from "@/sync/types";

export function setDone(todo: Todo, done: boolean) {
  return todo.update({ done });
}

type RowProps = { todo: Todo };
export const Checkbox = live(({ todo }: RowProps) => {
  return (
    <label>
      <input
        type="checkbox"
        checked={todo.done}
        onChange={(event) => {
          setDone(todo, event.target.checked);
        }}
      />
      {todo.title}
    </label>
  );
});

type Props = { projectId: string };

export const Checklist = live(({ projectId }: Props) => {
  const todos = db.todo.where({ projectId });
  return todos.all.map((todo) => {
    return <Checkbox key={todo.id} todo={todo} />;
  });
});

export function OpenCount({ projectId }: Props) {
  return useLive(() => {
    return db.todo.where({ projectId, done: false }).count;
  });
}`,
  },
  provider: {
    title: "src/app/providers.tsx",
    lang: "tsx",
    code: `"use client";
import { DatabaseProvider } from "@clientdb/react";
import type { ReactNode } from "react";
import { db } from "@/sync/db";

type Props = { children: ReactNode };

export function Providers({ children }: Props) {
  return (
    <DatabaseProvider
      db={db}
      ready
      fallback={<p>Opening checklist…</p>}
    >
      {children}
    </DatabaseProvider>
  );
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
  clientdb.capture_887730cd('3:8f4a0390');`,
  },
  lazy: {
    title: "src/thread.ts",
    lang: "ts",
    code: `import type { Todo } from "@/sync/types";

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

// Checked against the read and write results of the same rules on Postgres.
export const roles = [
  { name: "Member", project: true, inviteCode: false, edit: true },
  { name: "Admin", project: true, inviteCode: true, edit: true },
  { name: "Non-member", project: false, inviteCode: false, edit: false },
] as const;
