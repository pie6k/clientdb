import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { cpSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import next from "next";
import pg from "pg";
import { markdownSnippets } from "../../docs-check/check";

const here = import.meta.dirname;
const root = join(here, "../..");
const test = process.argv.includes("--test");
const app = join(here, test ? ".test-app" : ".app");
const fixture = join(root, "docs-check/apps/todo");
const bin = (name: string) => join(root, "node_modules/.bin", name);
const url = process.env.CLIENTDB_TEST_PG;
if (!url) throw new Error("Set CLIENTDB_TEST_PG to a local Postgres URL with CREATE DATABASE rights.");

// The guide owns the code. Only the surrounding page, demo users and data live here.
rmSync(app, { recursive: true, force: true });
cpSync(join(here, "app"), join(app, "src/app"), { recursive: true });
cpSync(join(here, "auth.ts"), join(app, "src/lib/auth.ts"));
cpSync(join(here, "next.config.ts"), join(app, "next.config.ts"));
writeFileSync(join(app, "tsconfig.json"), JSON.stringify({
  compilerOptions: { target: "ES2023", strict: true, skipLibCheck: true, moduleResolution: "bundler", paths: { "@/*": ["./src/*"] } },
}));
for (const snippet of markdownSnippets(join(root, "web/content/docs/quick-start.mdx"), "todo")) {
  if (!snippet.path) continue;
  const file = join(app, snippet.path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, snippet.code);
}
execFileSync(bin("prisma"), ["generate"], { cwd: fixture, stdio: "inherit" });
symlinkSync(join(fixture, "src/generated"), join(app, "src/generated"), "dir");
cpSync(join(fixture, "src/lib/prisma.ts"), join(app, "src/lib/prisma.ts"));
execFileSync(bin("next"), ["build", app], { cwd: root, stdio: "inherit" });

const admin = new pg.Client({ connectionString: url });
const name = `clientdb_example_${crypto.randomUUID().replaceAll("-", "")}`;
const database = new URL(url);
database.pathname = `/${name}`;
process.env.DATABASE_URL = database.href;
await admin.connect();
await admin.query(`CREATE DATABASE ${name}`);
try {
  execFileSync(bin("prisma"), ["db", "push"], { cwd: fixture, stdio: "inherit" });
  const { prisma } = await import("../../docs-check/apps/todo/src/lib/prisma");
  try {
    for (const user of ["Alice", "Bob"]) {
      await prisma.user.create({ data: { id: user.toLowerCase(), email: `${user}@example.test`, name: user, passwordHash: "unused" } });
    }
    await prisma.project.create({
      data: {
        id: "launch", name: "Launch checklist",
        members: { create: [{ userId: "alice", role: "admin" }, { userId: "bob" }] },
        todos: { create: [
          { title: "Review the release notes", authorId: "alice" },
          { title: "Publish the new guide", authorId: "bob" },
        ] },
      },
    });
    const site = next({ dir: app, dev: false });
    await site.prepare();
    const handle = site.getRequestHandler();
    const servers = ["alice", "bob"].map((viewer) => createServer((request, response) => {
      request.headers["x-example-viewer"] = viewer;
      void handle(request, response);
    }).listen(0, "127.0.0.1"));
    try {
      const [alice, bob] = await Promise.all(servers.map(async (server) => {
        if (!server.listening) await once(server, "listening");
        const address = server.address();
        if (!address || typeof address === "string") throw new Error("Expected a local HTTP server");
        return `http://127.0.0.1:${address.port}`;
      }));
      if (test) {
        const { verify } = await import("./verify");
        await verify(alice!, bob!, () => prisma.member.deleteMany({ where: { userId: "bob" } }));
      } else {
        console.log(`Alice: ${alice}\nBob:   ${bob}\nPress Ctrl+C to remove this example database.`);
        await Promise.race([once(process, "SIGINT"), once(process, "SIGTERM")]);
      }
    } finally {
      for (const server of servers) server.close();
      await site.close();
    }
  } finally {
    await prisma.$disconnect();
  }
} catch (error) {
  // Next installs an uncaught-exception handler. A failed browser assertion must still fail CI.
  console.error(error);
  process.exitCode = 1;
} finally {
  await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
  await admin.end();
}
