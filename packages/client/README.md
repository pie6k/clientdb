# @clientdb/client

The TypeScript client for [clientdb](https://clientdb.com/docs). Read typed rows from a local database, edit them immediately and sync changes with your server. The same entity appears in every list and relation that refers to it. Checking off a todo updates the project checklist and its open count together.

Install `npm install @clientdb/client @clientdb/schema`. You'll need a shared schema and clientdb sync endpoints. The [Next.js guide](https://clientdb.com/docs/quick-start) sets up both.

## Open a checklist

This example uses a project with a `todos` relation and a todo with `projectId`, `authorId`, `title` and `done`. The sync URL defaults to `/api/sync`. IndexedDB is optional; it keeps rows and pending edits across browser sessions.

```ts
import { createDatabaseClient, indexedDb } from "@clientdb/client";
import { schema } from "@/sync/schema";

export const db = createDatabaseClient({
  schema,
  storage: indexedDb({ name: "project-checklists" }),
});

export async function openChecklist(projectId: string) {
  await db.$ready();
  const open = db.todo.where({ projectId, done: false }).orderBy("title");
  await open.preload();
  return open;
}
```

`openChecklist()` waits for the project's todos. Then read `.all`, `.first` or `.count` synchronously. To display cached rows while the rest arrive, read the collection directly and check `.status` instead of awaiting `preload()`.

## Update the display when a row changes

```ts
import { db } from "@/sync/db";

export function watchOpenCount(projectId: string, show: (count: number) => void) {
  const open = db.todo.where({ projectId, done: false });
  return db.$effect(() => {
    show(open.count);
  });
}

export function complete(todoId: string) {
  const todo = db.todo.get(todoId);
  if (!todo) return;
  return todo.update({ done: true });
}
```

`watchOpenCount` returns a function that stops observation. `update` returns a transaction handle. The change is visible before confirmation; if the server refuses it, the client rolls it back. Await `handle.confirmed` for one write or subscribe with `db.$onTransactionError()` for background writes.

For a Save/Cancel form, assign fields and call `save()` or `revert()`. For several changes that must succeed together, use `db.$transaction()`. Use `db.$undo()` to reverse a saved edit.

## Choose a binding

Built-in signals work without a UI framework. [`@clientdb/react`](https://clientdb.com/docs/client/reactivity) tracks component reads. [`@clientdb/mobx`](https://clientdb.com/docs/reference/client) lets an existing MobX application observe the same entities.

[Queries](https://clientdb.com/docs/client/queries) · [Writes](https://clientdb.com/docs/client/mutations) · [Offline use](https://clientdb.com/docs/storage) · [Testing](https://clientdb.com/docs/guides/testing) · [Client API](https://clientdb.com/docs/reference/client)

License: [Apache-2.0](LICENSE).
