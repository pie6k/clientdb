# @clientdb/core

The platform-neutral part of [clientdb](https://clientdb.com/docs). `Replica` combines server-confirmed rows with pending local edits and reports what changed. The package also exports the wire types shared by the server and client.

Use `@clientdb/client` for an application: it handles networking, local storage and the typed database API. Use `@clientdb/core` when building a client adapter, testing replica behavior or implementing a transport.

`npm install @clientdb/core @clientdb/schema`

## See a rejected edit roll back

This in-memory example creates a todo locally, then feeds the replica a refusal as if the viewer had lost permission while offline. It doesn't need a database or network.

```ts
import { Replica } from "@clientdb/core";
import { schema } from "@/sync/schema";

const replica = new Replica(schema, { clientId: "checklist-device" });
replica.commit("add-review", [
  {
    type: "create",
    model: "todo",
    id: "review",
    data: {
      title: "Review the checklist",
      done: false,
      projectId: "launch",
      authorId: "maya",
    },
  },
]);

const optimistic = replica.take();
console.log(optimistic.rows.length, replica.outbox().length); // 1, 1

replica.receive({
  syncId: null,
  actions: [],
  rejected: [{
    clientTransactionId: "add-review",
    code: "Forbidden",
    message: "You can no longer add todos to this project.",
  }],
});

const reconciled = replica.take();
console.log(reconciled.settled[0]?.rejection?.code); // Forbidden
console.log(replica.get("todo", "review")); // undefined
```

`commit` applies a local transaction. It doesn't contact a server or grant permission. `outbox()` lists pending transactions in order. `take()` returns changes since the previous call, so pass that result to every consumer before calling it again.

## Connect a replica

- During bootstrap, use `setAccess` for tokens and the plan, then `ingest` for row batches. `ingest` takes ownership of the arrays. Apply the position only after the stream completes.
- Before sending new transactions, call `stampBases()` with a sync position already established. Persist pending transactions separately from the confirmed rows in `ChangeSet.persist`.
- Pass `SyncPacket` values to `receive`. Handle `ChangeSet.requests` with `answer(id, result)` or `retry(id)`, and relay new interest and replay requests to the transport.

See the [sync protocol](https://clientdb.com/docs/reference/protocol) for message types, checkpoints and retry rules, or [how sync works](https://clientdb.com/docs/how-it-works) for the application-level flow.

License: Apache-2.0.
