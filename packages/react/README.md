# @clientdb/react

React bindings for [clientdb](https://clientdb.com/docs). Render a checklist directly from your typed database client. When someone checks a todo or a teammate edits its title, the components that read those values update.

In a React 18+ app, run `npm install @clientdb/react @clientdb/client @clientdb/schema`. Start with the [Next.js guide](https://clientdb.com/docs/quick-start) if you don't have a client yet.

## Render a project checklist

Mount a single stable client in `DatabaseProvider`. `ready` shows the fallback during startup. A project's todos can still load on demand, so the list checks its own status.

```tsx
import { DatabaseProvider, live } from "@clientdb/react";
import { db } from "@/sync/db";

const Checklist = live(({ projectId }: { projectId: string }) => {
  const list = db.todo.where({ projectId }).orderBy("title");
  const todos = list.all;
  return (
    <section>
      {list.status !== "complete" && <p>Checklist incomplete</p>}
      {todos.map((todo) => {
        return (
          <label key={todo.id}>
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
      })}
    </section>
  );
});

export function ProjectScreen({ projectId }: { projectId: string }) {
  return (
    <DatabaseProvider db={db} ready fallback={<p>Opening projects…</p>}>
      <Checklist projectId={projectId} />
    </DatabaseProvider>
  );
}
```

`live()` tracks the fields, relations and collections read during render. If you move the label into a child component and pass it a todo, wrap the child in `live()` too.

## Subscribe to a single value

```tsx
import { useDatabase, useLive } from "@clientdb/react";
import type { db } from "@/sync/db";

export function ProjectName({ projectId }: { projectId: string }) {
  const database = useDatabase<typeof db>();
  const name = useLive(() => {
    return database.project.get(projectId)?.name;
  });
  return <span>{name ?? "Project"}</span>;
}
```

Read `.name` inside `useLive()` so a rename triggers a render. The selector sees the latest props without a dependency array. `useDatabase()` needs a provider; `useLive()` with an imported signals client also works without one.

Use `useTransactionErrors(listener)` under the provider for rolled-back edits. With a MobX client, use `observer()` from `mobx-react-lite` instead of `useLive()`.

[React guide](https://clientdb.com/docs/client/reactivity) · [Loading data](https://clientdb.com/docs/guides/load-modes) · [Writes](https://clientdb.com/docs/client/mutations) · [Errors](https://clientdb.com/docs/reference/errors)

License: [Apache-2.0](LICENSE).
