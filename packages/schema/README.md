# @clientdb/schema

This package defines the data your [clientdb](https://clientdb.com/docs) app shares between the browser and server. Describe a relation once and get its foreign key, both directions of navigation and the TypeScript types for reads and writes.

Use `npm install @clientdb/schema` when you want to define models in TypeScript. If you already use Prisma, [generate this schema from your models](https://clientdb.com/docs/schema/prisma) instead.

## Model a project checklist

Put the schema in a module both the server and client can import, such as `src/sync/schema.ts`:

```ts
import { createSchema, model, t } from "@clientdb/schema";

export const schema = createSchema({
  user: model({
    name: t.string(),
    email: t.string().unique().restricted(),
  }),
  project: model({
    name: t.string(),
  }),
  member: model(
    {
      user: t.belongsTo("user", { inverse: "memberships" }).mayBeUnreadable(),
      project: t.belongsTo("project", { inverse: "members", onDelete: "cascade" }),
      role: t.string(),
    },
    { unique: [["projectId", "userId"]] },
  ),
  todo: model({
    title: t.string(),
    done: t.boolean().default(false),
    project: t.belongsTo("project", { inverse: "todos", onDelete: "cascade" }),
    author: t.belongsTo("user", { inverse: "todos" }).mayBeUnreadable(),
  }),
});
```

`todo.project` adds a `projectId` column to the row and a `todos` collection on the project. Each row gets a string ID the device can generate offline. A new todo starts unchecked, and deleting a project deletes its todos and memberships.

## Derive the types

```ts
import type { ClientRow, Insert, Row, Update } from "@clientdb/schema";
import type { schema } from "@/sync/schema";

export type NewTodo = Insert<typeof schema, "todo">;
export type SavedTodo = Row<typeof schema, "todo">;
export type TodoPatch = Update<typeof schema, "todo">;
export type VisibleProfile = ClientRow<typeof schema, "user">;
```

`NewTodo` requires `title`, `projectId` and `authorId`. `SavedTodo` also has `id` and `done`. `TodoPatch` can't change the ID. In `VisibleProfile`, `email` can be `undefined` for a reader who isn't allowed to see it.

The schema describes data, not access. Keep password hashes in the authentication system. Add [permissions](https://clientdb.com/docs/server/permissions) for the rows and a field read rule for `email` before connecting a client.

[Quickstart](https://clientdb.com/docs/try) · [Schema guide](https://clientdb.com/docs/schema) · [API reference](https://clientdb.com/docs/reference/schema)

License: [Apache-2.0](LICENSE).
