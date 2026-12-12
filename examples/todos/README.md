# A checklist shared by two people

This Next.js example uses a real Postgres database and two local sign-ins. It assembles the TypeScript files in the [Next.js guide](https://clientdb.com/docs/quick-start) into a working app. The surrounding page, seed data and test sign-in live here.

From the repository root with Node.js 22+, Corepack and a local Postgres role allowed to create databases:

```bash
corepack enable
yarn install --immutable
export CLIENTDB_TEST_PG='postgresql://localhost/postgres'
yarn example
```

Open both printed URLs. Check **Review the release notes** as Alice. After her write is no longer pending, select **Sync now** as Bob. His copy should now be checked too. Stop the runner with Ctrl+C to drop the disposable database.

To verify offline edits, reload, reconnect and loss of access:

```bash
yarn playwright install chromium
yarn example --test
```

The runner assigns each port a user. Never use that arrangement to authenticate real users: resolve a verified session in your [sync route](https://clientdb.com/docs/server/auth).
