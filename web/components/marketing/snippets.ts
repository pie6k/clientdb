/**
 * Code shown on the landing page, all about one example app: projects with members and todos, some todos private.
 * The clientdb snippets use the real API (see the docs); the `normal…` ones show the same app without clientdb.
 */
export const SNIPPETS = {
  schemaPrisma: {
    title: "prisma/schema.prisma",
    lang: "prisma",
    code: `
generator clientdb {
  provider = "clientdb-prisma"
  output   = "../src/generated/clientdb"
}

model User {
  id           String   @id @default(uuid())
  name         String
  passwordHash String
  memberships  Member[]
  todos        Todo[]
  comments     Comment[]
}

model Project {
  id      String   @id @default(uuid())
  name    String
  members Member[]
  todos   Todo[]
}

model Member {
  id        String  @id @default(uuid())
  role      Role    @default(member)
  user      User    @relation(fields: [userId], references: [id])
  userId    String
  project   Project @relation(fields: [projectId], references: [id])
  projectId String
}

enum Role {
  member
  admin
}

model Todo {
  id        String   @id @default(uuid())
  title     String
  done      Boolean  @default(false)
  isPrivate Boolean  @default(false)
  createdAt DateTime @default(now())
  project   Project  @relation(fields: [projectId], references: [id])
  projectId String
  author    User     @relation(fields: [authorId], references: [id])
  authorId  String
  comments  Comment[]
}

model Comment {
  id       String @id @default(uuid())
  body     String
  todo     Todo   @relation(fields: [todoId], references: [id], onDelete: Cascade)
  todoId   String
  author   User   @relation(fields: [authorId], references: [id])
  authorId String
}`,
  },
  schemaFromPrisma: {
    title: "src/sync/schema.ts",
    lang: "ts",
    code: `
import { fromPrisma } from "@clientdb/prisma";
import { prismaModels } from "@/generated/clientdb"; // written by the generator above

// Relations and onDelete come from schema.prisma: onDelete: Cascade deletes comments with their todo, on devices too.
// Auth models (Session, Account, …) never sync. Columns that look secret need a decision:
export const schema = fromPrisma(prismaModels, {
  omit: { User: ["passwordHash"] }, // stays on the server
  models: {
    // loaded when the app starts; other models load when something reads them
    User: { load: "eager" },
    Project: { load: "eager" },
    Member: { load: "eager" },
    Todo: { load: "eager" },
  },
});
export type Schema = typeof schema;`,
  },
  schemaTs: {
    title: "src/sync/schema.ts",
    lang: "ts",
    code: `
import { createSchema, model, t } from "@clientdb/schema";

// Each model gets an id. t.belongsTo adds the key column (member.user → member.userId) and both sides of the relation.
// Eager models load when the app starts; the others when something reads them.
const user = model({ name: t.string() }, { load: "eager" });
const project = model({ name: t.string() }, { load: "eager" });
const member = model(
  {
    user: t.belongsTo("user", { inverse: "memberships" }),
    project: t.belongsTo("project", { inverse: "members" }),
    role: t.enum(["member", "admin"]).default("member"),
  },
  { load: "eager" },
);
const todo = model(
  {
    project: t.belongsTo("project", { inverse: "todos" }),
    author: t.belongsTo("user", { inverse: "todos" }),
    title: t.string(),
    done: t.boolean().default(false),
    isPrivate: t.boolean().default(false),
    createdAt: t.timestamp().defaultNow(),
  },
  { load: "eager" },
);
const comment = model({
  // comments are deleted with their todo (and come back with it on undo)
  todo: t.belongsTo("todo", { inverse: "comments", onDelete: "cascade" }),
  author: t.belongsTo("user", { inverse: "comments" }),
  body: t.string(),
});

// Models are named by their key
export const schema = createSchema({ user, project, member, todo, comment });
export type Schema = typeof schema;`,
  },
  permissionsBase: {
    title: "src/sync/permissions/project.ts",
    lang: "ts",
    code: `
import { defineModelRules, defineRule } from "@clientdb/server";
import { schema } from "../schema";

// Typed conditions, reused by the rules of other models. $.viewer is the signed-in user.
export const isMember = defineRule(schema, "project", (project, $) => {
  return project.members.some((member) => {
    return member.userId.is($.viewer.id);
  });
});

export const isAdmin = defineRule(schema, "project", (project, $) => {
  return project.members.some((member) => {
    return $.and(member.userId.is($.viewer.id), member.role.is("admin"));
  });
});

export const projectRules = defineModelRules(schema, "project", {
  read: (project) => {
    return isMember(project);
  },
});`,
  },
  permissionsTodo: {
    title: "src/sync/permissions/todo.ts",
    lang: "ts",
    code: `
import { defineModelRules } from "@clientdb/server";
import { schema } from "../schema";
import { isAdmin, isMember } from "./project";

export const todoRules = defineModelRules(schema, "todo", {
  read: (todo, $) => {
    // Members see todos that aren't private; a private todo is seen by its author and by admins
    return $.anyOf({
      shared: [todo.isPrivate.is(false), isMember(todo.project)],
      author: todo.authorId.is($.viewer.id),
      admin: isAdmin(todo.project),
    });
  },
  create: {
    when: (todo) => {
      return isMember(todo.project);
    },
    enforce: ($) => ({ authorId: $.viewer.id }), // must equal the signed-in user, or the write is rejected
  },
  update: {
    when: (todo) => {
      return isMember(todo.project);
    },
    fields: ["title", "done"],
  },
});

// A comment is readable whenever its todo is
export const commentRules = defineModelRules(schema, "comment", {
  read: (comment, $) => {
    return $.canRead(comment.todo);
  },
  create: {
    when: (comment, $) => {
      return $.canRead(comment.todo);
    },
    enforce: ($) => ({ authorId: $.viewer.id }),
  },
});`,
  },
  permissionsIndex: {
    title: "src/sync/permissions/index.ts",
    lang: "ts",
    code: `
import { definePermissions } from "@clientdb/server";
import { schema } from "../schema";
import { memberRules } from "./member";
import { projectRules } from "./project";
import { commentRules, todoRules } from "./todo";
import { userRules } from "./user";

// A model without a read rule is an error in development; mark models devices never see \`serverOnly\` in the schema
export const permissions = definePermissions(schema, [userRules, projectRules, memberRules, todoRules, commentRules]);`,
  },
  route: {
    title: "src/app/api/sync/[...path]/route.ts",
    lang: "ts",
    code: `
import { createEngine } from "@clientdb/server";
import { clientdbHandler } from "@clientdb/server/next";
import { getSession } from "@/lib/auth"; // your auth, e.g. Better Auth
import { permissions } from "@/sync/permissions";

const engine = createEngine({ permissions });

export const { GET, POST } = clientdbHandler(engine, {
  // Who is asking: the signed-in user, or null
  session: async (request) => {
    const session = await getSession(request);
    if (!session) {
      return null;
    }
    return { viewer: session.userId };
  },
});`,
  },
  clientSync: {
    title: "src/sync/db.ts",
    lang: "ts",
    code: `
"use client";
import { createDatabaseClient, indexedDb, type EntitiesOf } from "@clientdb/client";
import { schema, type Schema } from "./schema";

// Talks to /api/sync, the endpoint from step 3. Who the user is comes from the server.
export const db = createDatabaseClient({
  schema,
  storage: indexedDb(), // keeps the data on the device
});

export type DB = EntitiesOf<Schema>;
export type Todo = DB["Todo"];
export type Project = DB["Project"];`,
  },
  clientLive: {
    title: "src/app/Todos.tsx · live()",
    lang: "tsx",
    code: `
import { live } from "@clientdb/react";
import { db } from "@/sync/db";

// live() re-renders the component when anything it read changes
export const Todos = live(({ projectId }: { projectId: string }) => {
  const todos = db.todo.where({ projectId }).orderBy("createdAt").all;
  return (
    <ul>
      {todos.map((todo) => {
        return (
          <li key={todo.id}>
            <input type="checkbox" checked={todo.done} onChange={() => { todo.update({ done: !todo.done }); }} />
            {todo.title}
          </li>
        );
      })}
    </ul>
  );
});`,
  },
  clientUseLive: {
    title: "src/app/Todos.tsx · useLive()",
    lang: "tsx",
    code: `
import { live, useLive } from "@clientdb/react";
import { db, type Todo } from "@/sync/db";

// useLive() re-renders the component when the value it returns changes
export function Todos({ projectId }: { projectId: string }) {
  const todos = useLive(() => {
    return db.todo.where({ projectId }).orderBy("createdAt").all;
  });
  return (
    <ul>
      {todos.map((todo) => {
        return <TodoRow key={todo.id} todo={todo} />;
      })}
    </ul>
  );
}

// Rows read several fields: live() tracks them all
const TodoRow = live(({ todo }: { todo: Todo }) => {
  return (
    <li>
      <input type="checkbox" checked={todo.done} onChange={() => { todo.update({ done: !todo.done }); }} />
      {todo.title}
    </li>
  );
});`,
  },

  normalQuery: {
    title: "src/app/api/projects/[id]/todos/route.ts",
    lang: "ts",
    code: `
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  const { id } = await params;
  const member = await prisma.member.findFirst({ where: { projectId: id, userId: user.id } });
  if (!member) return new Response("Forbidden", { status: 403 });

  const todos = await prisma.todo.findMany({
    where: { projectId: id, ...(member.role === "admin" ? {} : { isPrivate: false }) },
    orderBy: { createdAt: "asc" },
  });
  return Response.json(todos);
}`,
  },
  normalMutation: {
    title: "src/app/api/todos/[id]/route.ts",
    lang: "ts",
    code: `
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  const { id } = await params;
  const todo = await prisma.todo.findUnique({ where: { id } });
  if (!todo) return new Response("Not found", { status: 404 });

  const member = await prisma.member.findFirst({ where: { projectId: todo.projectId, userId: user.id } });
  if (!member || (todo.isPrivate && member.role !== "admin")) return new Response("Forbidden", { status: 403 });

  const { done } = await request.json();
  return Response.json(await prisma.todo.update({ where: { id }, data: { done } }));
}

// …then POST and DELETE, and the same checks again for projects, members and comments.`,
  },
  normalView: {
    title: "src/app/Todos.tsx",
    lang: "tsx",
    code: `
"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Todo } from "@prisma/client";
import { ErrorMessage, Spinner } from "@/components/ui";

export function Todos({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const { data: todos, isPending, error } = useQuery<Todo[]>({
    queryKey: ["todos", projectId],
    queryFn: () => fetch(\`/api/projects/\${projectId}/todos\`).then((response) => response.json()),
  });
  const toggle = useMutation({
    mutationFn: (todo: Todo) =>
      fetch(\`/api/todos/\${todo.id}\`, { method: "PATCH", body: JSON.stringify({ done: !todo.done }) }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["todos", projectId] }),
  });

  if (isPending) return <Spinner />;
  if (error) return <ErrorMessage error={error} />;
  return (
    <ul>
      {todos.map((todo) => (
        <li key={todo.id}>
          <input type="checkbox" checked={todo.done} disabled={toggle.isPending} onChange={() => toggle.mutate(todo)} />
          {todo.title}
        </li>
      ))}
    </ul>
  );
}`,
  },
} as const;

export type SnippetName = keyof typeof SNIPPETS;
export type HighlightedSnippets = Record<SnippetName, { html: string; title: string; lang: string }>;
