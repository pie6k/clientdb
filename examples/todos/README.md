# One todo list, two teammates

Run the [Next.js + Prisma quick start](../../web/content/docs/quick-start.mdx) against a local Postgres database. The example builds the guide's TypeScript files, not a second copy of them.

From the repository root, use Node 22+, Corepack and a **local** Postgres account that can create databases:

```sh
corepack enable
yarn install --immutable
export CLIENTDB_TEST_PG=postgres://localhost:5432/postgres
yarn example
```

Use your own local Postgres connection string. The command creates a disposable database, seeds two teammates and prints two local URLs. Open both, tick a todo as Alice, then click **Sync now** as Bob. Stop with Ctrl+C to remove the example database.

Each local server plays one user. This is a test fixture, not authentication for a deployed app. Use your app's session in the route handler.

## What to change

- To change the schema selection, rules, route or todo component, edit its named code block in the [guide](../../web/content/docs/quick-start.mdx). The Prisma models are in the [docs fixture](../../docs-check/apps/todo/prisma/schema.prisma).
- The [page](app/project.tsx) adds the current viewer, pending count and manual sync button. The generated `.app/` directory is replaced on each run.

Run `yarn playwright install chromium` once, then `yarn example --test`. Chromium blocks sync requests while the page shell stays available. The test reloads an unsent edit, reconnects Alice, checks Bob's screen, removes Bob through Prisma and checks both screens again.
