# @clientdb/prisma

This package connects [clientdb](https://clientdb.com/docs) to your existing Prisma models on PostgreSQL. Keep your tables, migrations and server queries. A change made by Prisma Client can reach a device, and an edit from a device lands in the same table.

Supports Prisma 5, 6 and 7. Run `npm install @clientdb/prisma @clientdb/server @clientdb/schema` in the workspace where you run Prisma.

## Generate the model description

Keep your Prisma Client generator and add this block to `prisma/schema.prisma`:

```prisma
generator clientdb {
  provider = "clientdb-prisma"
  output   = "../src/generated/clientdb"
}
```

Run `npx prisma generate`. The new generator writes `src/generated/clientdb/index.ts`. It exports model metadata, not a database connection. Regenerate it whenever the Prisma schema changes.

## Choose what reaches devices

For a project checklist, put this in `src/sync/schema.ts`. The example uses `@/` for `src/`.

```ts
import { fromPrisma } from "@clientdb/prisma";
import { prismaModels } from "@/generated/clientdb";

export const schema = fromPrisma(prismaModels, {
  sync: ["User", "Project", "Member", "Todo"],
  omit: { User: ["passwordHash"] },
  models: {
    Project: { load: "eager" },
    Todo: { relations: { author: { mayBeUnreadable: true } } },
  },
});
```

`sync` lists the Prisma models to include. `omit` keeps password hashes out of the shared row types and off devices. If signup requires a hash, create users through Prisma. Projects load at startup, and todos load on demand. If permissions hide an author's profile, the client can still read `authorId` while `author` is `null`.

## Connect the server

Define [permissions](https://clientdb.com/docs/server/permissions) with `schema`, then export the engine from `src/sync/engine.ts`:

```ts
import { createEngine } from "@clientdb/server";
import { permissions } from "@/sync/permissions";

export const engine = createEngine({ permissions });
```

Point `DATABASE_URL` at the same PostgreSQL database as Prisma. Apply your Prisma migrations first. Run `npx clientdb setup src/sync/engine.ts` to install clientdb's storage, capture triggers and access plan, or let the engine do it on first use. You don't need to add clientdb tables to the Prisma schema.

Use the same `schema` on devices. Keep Prisma Client on the server. Existing Prisma writes sync without a wrapper; use `prismaTransaction(prisma)` when your server logic must commit together with a client's change.

[Integration guide](https://clientdb.com/docs/schema/prisma) · [Options and CLI](https://clientdb.com/docs/reference/prisma) · [Prisma writes](https://clientdb.com/docs/schema/prisma-writes)

License: [FSL-1.1-ALv2](LICENSE).
