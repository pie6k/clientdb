# @clientdb/server

Sync a local [clientdb](https://clientdb.com/docs) database with your own Postgres. Your app verifies who signed in. You define which rows and fields that person can read and which edits they can make. The server uses those rules for the initial download, later changes and writes that arrive after time offline.

For a shared checklist, give project members access to the project and let todos follow its read rule. Removing a membership changes what the former member receives on the next sync. That works whether the membership changed through clientdb, Prisma or a SQL job.

## Install

`npm install @clientdb/server @clientdb/schema`

Use `@clientdb/client` in the app. Share the [schema](https://clientdb.com/docs/schema) between client and server. Keep [permission rules](https://clientdb.com/docs/server/permissions), database credentials and the engine on the server.

## Serve sync over HTTP

Set `DATABASE_URL` to your Postgres connection string. With `permissions` defined for the checklist schema, export an engine from `src/sync/engine.ts`:

```ts
import { createEngine } from "@clientdb/server";
import { permissions } from "@/sync/permissions";

export const engine = createEngine({ permissions });
```

Route `/api/sync/*` to a Fetch handler. This example verifies a provider JWT and uses its subject as the viewer's user ID. Replace the issuer, audience and key URL with your provider's values, or use a [cookie session](https://clientdb.com/docs/server/auth).

```ts
import { createFetchHandler, verifyJwt } from "@clientdb/server";
import { engine } from "@/sync/engine";

export const handleSync = createFetchHandler(engine, {
  session: verifyJwt({
    issuer: "https://auth.example.com/",
    audience: "checklist",
    jwks: "https://auth.example.com/.well-known/jwks.json",
  }),
});
```

The client defaults to `/api/sync`. For JWT authentication, give it a `token` callback that returns the current bearer token. HTTP alone works in serverless deployments; use `createSyncServer` on a long-running Node process for WebSockets.

## Deploy

The default engine installs sync infrastructure on first use. Native schemas get engine-owned model tables. A [Prisma mapping](https://clientdb.com/docs/schema/prisma) uses your existing tables. In both cases Postgres triggers capture committed changes, including external writes.

For a managed release, preview with `npx clientdb migrate src/sync/engine.ts --dry-run`. Run the same command without `--dry-run` to apply versions, update sync and prune retained history. Use `DIRECT_URL` for migration when your app uses a transaction pooler.

- [Quickstart](https://clientdb.com/docs/try) · [Next.js](https://clientdb.com/docs/quick-start) · [HTTP and WebSockets](https://clientdb.com/docs/transports/http)
- [Engine API](https://clientdb.com/docs/server/engine) · [Server writes](https://clientdb.com/docs/server/writes) · [Testing](https://clientdb.com/docs/guides/testing)
- [Setup and migrations](https://clientdb.com/docs/server/migrations) · [Operations](https://clientdb.com/docs/server/postgres)

License: FSL-1.1-ALv2.
