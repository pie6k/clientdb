# clientdb

clientdb is a TypeScript library for reading and editing Postgres data as local objects. Your server chooses the rows and fields each person may receive. Your app reads from that local copy and syncs edits back through one route.

When someone finishes a task, the project list and the sidebar count can change together, even offline. Both read the same task. Your code doesn't need to find and invalidate every request that included it. Postgres still decides what commits, and changes made through your existing SQL or Prisma code sync too.

## Try it with two clients

Use Node.js 22+ in an empty directory. This example uses a test server in memory; it needs no Postgres connection and doesn't enforce access rules.

```bash
npm init -y
npm install @clientdb/client@0.9.2 @clientdb/schema@0.9.2
npm install -D tsx
```

Save as `checklist.mts`:

```ts
import { createTestClient } from "@clientdb/client/testing";
import { createSchema, model, t } from "@clientdb/schema";

const todo = model({
  title: t.string(),
  done: t.boolean(),
}, { load: "eager" });
const schema = createSchema({ todo });

const laptop = createTestClient(schema, {
  seed: {
    todo: [{ id: "review", title: "Review the release notes", done: false }],
  },
});
const phone = createTestClient(schema, { server: laptop.server });

const onLaptop = laptop.db.todo.where({ done: false });
const onPhone = phone.db.todo.where({ done: false });
console.log("Before:", onLaptop.count, onPhone.count);

laptop.setOnline(false);
const edit = onLaptop.first!.update({ done: true });
laptop.db.$flush();
console.log("Offline:", onLaptop.count, onPhone.count);

laptop.setOnline(true);
await edit.confirmed;
console.log("Reconnected:", onLaptop.count, onPhone.count);
```

Run `npx tsx checklist.mts`. The two open counts start at `1 1`. Only the laptop's count changes offline (`0 1`). When it reconnects, the phone catches up (`0 0`).

## Use your own Postgres database

1. [Select Prisma models](https://clientdb.com/docs/schema/prisma) or [define a TypeScript schema](https://clientdb.com/docs/schema). Load small tables up front and larger ones on demand.
2. [Write server-side permissions](https://clientdb.com/docs/server/permissions) and [mount a sync route](https://clientdb.com/docs/transports/http) using your existing sign-in flow.
3. [Read from a browser client](https://clientdb.com/docs/client/queries) or [render a React view](https://clientdb.com/docs/client/reactivity). Enable [IndexedDB](https://clientdb.com/docs/storage) to keep saved data and pending edits between visits.

[Run the Next.js example](https://clientdb.com/docs/quick-start) to see this with two viewers and a real database. [Adopting clientdb incrementally](https://clientdb.com/docs/thinking-in-clientdb) covers how to keep your existing write endpoints.

## Packages

| Package | Use it for |
| --- | --- |
| [@clientdb/client](packages/client) | Live collections, edits, undo, storage and sync |
| [@clientdb/react](packages/react) | Subscribing components to the data they render |
| [@clientdb/mobx](packages/mobx) | Using MobX in place of the built-in signals |
| [@clientdb/schema](packages/schema) | Shared model definitions and inferred types |
| [@clientdb/prisma](packages/prisma) | Generating a schema from existing Prisma models |
| [@clientdb/server](packages/server) | Permissions, transactions and the Postgres sync engine |
| [@clientdb/core](packages/core) | Shared protocol and replication primitives |
| [Swift](swift) | The native client |

See the [API reference](https://clientdb.com/docs/public-api-overview) or [plain-text documentation](https://clientdb.com/llms.txt).

## Work on this repository

Use Node.js 22+ and Corepack. Run `yarn install --immutable`, then `yarn build`. `yarn typecheck` checks the workspace, `yarn test` runs tests and `yarn docs:check` checks the TypeScript examples. Set `CLIENTDB_TEST_PG` to a local Postgres URL with permission to create databases for database-backed tests.

## License

The client, React, MobX, schema and core packages use Apache-2.0. The server and Prisma integration use FSL-1.1-ALv2. See [the license terms](LICENSE.md) before using the server in a competing service.
