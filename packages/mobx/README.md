# @clientdb/mobx

Use [clientdb](https://clientdb.com/docs) with an existing MobX app. A MobX derivation can read a project selection from your UI store and a checklist count from the database. Changing either one updates the same display. You don't need to copy synced rows into a second observable store.

Install `npm install @clientdb/mobx @clientdb/client @clientdb/schema mobx`. The adapter uses your app's MobX (6.10 or newer). The [Next.js guide](https://clientdb.com/docs/quick-start) covers the shared schema and server.

## Make client reads observable

Choose the adapter when creating the client. Put this configuration in the app's database module so every view uses the same instance.

```ts
import { createDatabaseClient } from "@clientdb/client";
import { mobxReactivity } from "@clientdb/mobx";
import { autorun, observable } from "mobx";
import { schema } from "@/sync/schema";

export const db = createDatabaseClient({ schema, reactivity: mobxReactivity() });
export const selectedProject = observable.box<string | null>(null);

export function watchSelection() {
  return autorun(() => {
    const projectId = selectedProject.get();
    if (!projectId) return;
    const open = db.todo.where({ projectId, done: false });
    const count = open.count;
    console.log(open.status === "complete" ? `${count} left` : "Loading checklist…");
  });
}
```

Call `watchSelection()` to start and its returned disposer to stop. `autorun` tracks the selected ID, collection and loading state. Once you select a different project, the previous checklist no longer drives the count.

## Render with observer

For React, install `mobx-react-lite`. Read the fields inside the component that renders them. Use the MobX-backed `db` above.

```tsx
import { observer } from "mobx-react-lite";
import { db } from "@/sync/db";

export const TodoCheckbox = observer(({ todoId }: { todoId: string }) => {
  const todo = db.todo.get(todoId);
  if (!todo) return null;
  return (
    <label>
      <input
        type="checkbox"
        checked={todo.done}
        disabled={db.$session.readOnly}
        onChange={(event) => {
          todo.update({ done: event.currentTarget.checked });
        }}
      />
      {todo.title}
    </label>
  );
});
```

The client still owns writes, confirmation and rollback. The adapter changes how reads are tracked, not what gets synced. `DatabaseProvider` from `@clientdb/react` can handle startup, but `useLive()` is for signals. Use `observer()` here.

## Exports

- `mobxReactivity(mobx?)` returns the client's reactivity adapter. Pass a `MobxModule` only when you need to choose a particular copy of MobX.
- `computed(read, equals?)` wraps a MobX computed value. Read it with `.get()`. MobX manages its lifetime; the wrapper's `.dispose()` does nothing.
- `effect(fn)` uses MobX `autorun` and returns its disposer.

For code shared between signals and MobX clients, use `db.$computed()` and `db.$effect()`. The standalone helpers from `@clientdb/client` use signals, even when the database uses MobX.

[Client API](https://clientdb.com/docs/reference/client) · [React](https://clientdb.com/docs/client/reactivity) · [Models](https://clientdb.com/docs/client/models) · [Testing](https://clientdb.com/docs/guides/testing)

License: [Apache-2.0](LICENSE).
