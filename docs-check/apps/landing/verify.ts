/** Compiled and run in each generated landing app by `yarn docs:check snippets`. */
import assert from "node:assert/strict";
import { basename } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createDatabaseClient } from "@clientdb/client";
import { clientHeaders, type PullRequest } from "@clientdb/core";
import { connectClient, type ConnectedClient } from "@clientdb/server";
import { GET, POST } from "@/app/api/sync/[...path]/route";
import { engine } from "@/sync/engine";
import { admin } from "@/sync/permissions/read";
import { schema } from "@/sync/schema";
import { openThread } from "@/thread";
import { renameWebsite } from "@/update";
import { setupStatements } from "../../../packages/server/src/pg/setup";
import { files } from "../../../web/components/marketing/snippets";

const setup = basename(import.meta.dirname);
const native = setup === "landing-native";
const eager = setup === "landing-eager";
type Client = ConnectedClient<typeof schema>;

assert.equal(engine.tables.kind, native ? "native" : "external");
assert.equal(engine.tables.sql("todo").table, native ? '"m_todo"' : '"Todo"');
assert.deepEqual(Object.keys(schema.meta).sort(), ["comment", "project", "todo", "viewer"]);
assert.deepEqual([...schema.meta.project.fieldNames].sort(), ["id", "isPublic", "name"]);
assert.equal(schema.meta.comment.load, eager ? "eager" : "lazy");

function checkTrigger(statements: readonly string[]) {
  const trigger = statements.find((sql) => sql.includes('AFTER UPDATE ON "Todo"'));
  assert.equal(files.trigger.code.replace(/\s+/g, " "), `${trigger};`);
}

if (setup === "landing-prisma") {
  checkTrigger(await setupStatements(engine.setupInput(), null));
}

const projects = [
  { id: "site", name: "Website", isPublic: true },
  { id: "app", name: "Mobile app", isPublic: true },
  { id: "billing", name: "Billing", isPublic: false },
];
const todos = [
  { id: "docs", projectId: "site", title: "Update docs", done: false },
  { id: "release", projectId: "site", title: "Publish package", done: false },
];

async function seed() {
  const insert = (model: string, row: Record<string, unknown>) => engine.tables.insert(engine.pool, "default", model, row);
  for (const project of projects) await insert("project", project);
  for (const todo of todos) await insert("todo", todo);
  await insert("comment", { id: "one", todoId: "docs", body: "Add examples." });
  await insert("comment", { id: "two", todoId: "docs", body: "Reviewed." });
  await insert("comment", { id: "three", todoId: "release", body: "Tests passed." });
}

function checkProjects(db: Client["db"], isAdmin: boolean) {
  assert.equal(db.$viewerId, isAdmin ? "sam" : "maya");
  assert.equal(db.$session.claim(admin), isAdmin);
  const visible = projects.filter((project) => project.isPublic || isAdmin);
  assert.equal(db.project.count, visible.length);
  for (const project of visible) assert.deepEqual(db.project.get(project.id)?.toJSON(), project);
}

async function checkRole({ db }: Client, isAdmin: boolean) {
  checkProjects(db, isAdmin);
  const site = db.project.get("site")!;
  assert.equal(db.todo.count, 2);
  assert.deepEqual(site.todos.all.map((todo) => todo.id).sort(), ["docs", "release"]);
  for (const todo of todos) {
    const row = db.todo.get(todo.id)!;
    assert.equal(row.project, site);
    assert.deepEqual(row.toJSON(), todo);
  }
  const docs = db.todo.get("docs")!;
  assert.equal(docs.comments.status === "complete", eager);
  assert.deepEqual((await openThread(docs)).map((c) => c.body).sort(), ["Add examples.", "Reviewed."]);
  assert.deepEqual((await openThread(db.todo.get("release")!)).map((c) => c.body), ["Tests passed."]);

  await assert.rejects(site.update({ isPublic: false }).confirmed, /Forbidden/);
  await assert.rejects(docs.update({ projectId: "app" }).confirmed, /Forbidden/);
  await docs.update({ done: true, title: "Revised" }).confirmed;
  await docs.update({ done: false, title: "Update docs" }).confirmed;
  await engine.idle();
  assert.deepEqual(docs.toJSON(), todos[0]);
  checkProjects(db, isAdmin);
}

async function checkSql(maya: Client, sam: Client) {
  const open = () => [maya, sam].map(({ db }) => db.todo.where({ projectId: "site", done: false }).count);
  const log = async () => (await engine.pool.query(`SELECT 1 FROM clientdb.log WHERE action->>'model' = 'todo' AND action->>'id' = 'docs'`)).rowCount!;
  const before = await log();
  for (const outcome of ["ROLLBACK", "COMMIT"]) {
    const transaction = await engine.pool.connect();
    try {
      await transaction.query("BEGIN");
      assert.equal((await transaction.query(files.sql.code)).rowCount, 1);
      const queue = "SELECT 1 FROM clientdb.changes WHERE model = 'todo' AND row_id = 'docs'";
      assert.equal((await transaction.query(queue)).rowCount, 1);
      assert.equal((await engine.pool.query(queue)).rowCount, 0);
      assert.deepEqual(open(), [2, 2]);
      await transaction.query(outcome);
    } catch (error) {
      await transaction.query("ROLLBACK");
      throw error;
    } finally {
      transaction.release();
    }
    await engine.idle();
    const committed = outcome === "COMMIT";
    assert.equal(await log(), before + Number(committed));
    assert.deepEqual(open(), committed ? [1, 1] : [2, 2]);
  }
  await maya.db.todo.get("docs")!.update({ done: false }).confirmed;
  await engine.idle();
}

async function checkOffline(maya: Client, sam: Client) {
  const counts = () => [maya, sam].map(({ db }) => db.todo.where({ projectId: "site", done: false }).count);
  for (const refused of [true, false]) {
    maya.disconnect();
    const edit = maya.db.todo.get("docs")!.update({ done: true });
    const outcome = refused ? assert.rejects(edit.confirmed, /read.only/i) : edit.confirmed;
    await engine.idle();
    assert.equal(maya.db.$pendingCount, 1);
    assert.deepEqual(counts(), [1, 2]);
    if (refused) await maya.setSession({ readOnly: true });
    await maya.reconnect();
    await outcome;
    assert.equal(maya.db.$pendingCount, 0);
    assert.deepEqual(counts(), refused ? [2, 2] : [1, 1]);
    if (refused) await maya.setSession({ readOnly: false });
  }
  await maya.db.todo.get("docs")!.update({ done: false }).confirmed;
  await engine.idle();
}

async function checkConflicts(maya: Client, sam: Client) {
  for (const same of [false, true]) {
    for (const reverse of [false, true]) {
      // Both edits start from the original row. Deliver them independently in server order.
      maya.disconnect();
      sam.disconnect();
      const mayaEdit = maya.db.todo.get("docs")!.update(same ? { title: "Update setup docs" } : { done: true });
      const samEdit = sam.db.todo.get("docs")!.update({ title: "Update API docs" });
      // Let both outboxes flush to the disconnected test transports before reopening either.
      await engine.idle();
      assert.deepEqual([maya.db.$pendingCount, sam.db.$pendingCount], [1, 1]);
      for (const client of reverse ? [sam, maya] : [maya, sam]) await client.reconnect();
      await Promise.all([mayaEdit.confirmed, samEdit.confirmed]);
      await engine.idle();
      const title = same && reverse ? "Update setup docs" : "Update API docs";
      for (const { db } of [maya, sam]) {
        assert.deepEqual(db.todo.get("docs")!.toJSON(), { id: "docs", title, done: !same, projectId: "site" });
        assert.equal(db.$pendingCount, 0);
      }
      const stored = await engine.tables.get(engine.pool, "default", "todo", "docs", null);
      assert.deepEqual([stored?.title, stored?.done], [title, !same]);
      await maya.db.todo.get("docs")!.update({ title: "Update docs", done: false }).confirmed;
      await engine.idle();
    }
  }
}

async function checkTransports() {
  const url = "http://app.test/api/sync";
  const headers = clientHeaders({ schema: schema.id, clientId: "signed-out" });
  assert.equal((await GET(new Request(`${url}/bootstrap`, { headers }))).status, 401);
  const partials: unknown[] = [];
  const writes: unknown[] = [];
  const http = (token: string) => createDatabaseClient({
    schema, url, token: () => token,
    fetch: async (input, init) => {
      const request = new Request(input, init);
      const path = new URL(request.url).pathname;
      if (path === "/api/sync/partial") partials.push(await request.clone().json());
      if (path === "/api/sync/pull") {
        const body: PullRequest = await request.clone().json();
        for (const tx of body.transactions ?? []) writes.push(...tx.operations);
      }
      return request.method === "POST" ? POST(request) : GET(request);
    },
  });
  const { server, sync } = await import("@/server");
  const maya = http("fixture-a");
  const sam = http("fixture-b");
  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const nodeUrl = `http://127.0.0.1:${address.port}/api/sync`;
    const upgrades: string[] = [];
    server.on("upgrade", (req) => upgrades.push(new URL(req.url!, nodeUrl).pathname));
    const live = createDatabaseClient({ schema, url: nodeUrl, live: true, token: () => "fixture-a" });
    const liveAdmin = createDatabaseClient({ schema, url: nodeUrl, live: true, token: () => "fixture-b" });
    try {
      await Promise.all([maya.$ready(), sam.$ready(), live.$ready(), liveAdmin.$ready()]);
      assert.deepEqual(upgrades, ["/api/sync/live", "/api/sync/live"]);
      for (const db of [maya, live]) checkProjects(db, false);
      for (const db of [sam, liveAdmin]) checkProjects(db, true);
      assert.deepEqual(partials, []);
      const load = (key: string) => ({ loads: [{ model: "comment", field: "todoId", key }] });
      for (const id of ["docs", "docs", "release"]) {
        const comments = await openThread(maya.todo.get(id)!);
        assert.equal(comments.length, id === "docs" ? 2 : 1);
        assert.deepEqual(partials, eager ? [] : id === "docs" ? [load("docs")] : [load("docs"), load("release")]);
      }

      const storedName = async () => (await engine.tables.get(engine.pool, "default", "project", "site", null))?.name;
      const denied = renameWebsite(maya);
      assert.equal(maya.project.get("site")!.name, "Website v2");
      await assert.rejects(denied, /Forbidden/);
      assert.equal(maya.project.get("site")!.name, "Website");
      assert.equal(await storedName(), "Website");
      await renameWebsite(sam);
      assert.equal(await storedName(), "Website v2");
      const operation = { type: "update", model: "project", id: "site", data: { name: "Website v2" } };
      assert.deepEqual(writes, [operation, operation]);

      await liveAdmin.todo.get("docs")!.update({ done: true }).confirmed;
      const deadline = Date.now() + 5000;
      while (!live.todo.get("docs")!.done || live.project.get("site")!.name !== "Website v2") {
        assert.ok(Date.now() < deadline, "No live update on the Node connection");
        await delay(10);
      }
      assert.equal(maya.todo.get("docs")!.done, false);
      assert.equal(maya.project.get("site")!.name, "Website");
      await maya.$sync();
      assert.equal(maya.todo.get("docs")!.done, true);
      assert.equal(maya.project.get("site")!.name, "Website v2");
    } finally {
      await live.$close();
      await liveAdmin.$close();
    }
  } finally {
    await maya.$close();
    await sam.$close();
    await sync.close();
    server.close();
  }
}

if (process.env.DATABASE_URL) {
  assert.ok(process.env.CLIENTDB_TEST_PG);
  assert.match(new URL(process.env.DATABASE_URL).pathname, /^\/docs_[a-f0-9]{32}$/);
  const clients: Client[] = [];
  try {
    if (!native) await seed(); // existing tables and rows, before setup
    const statements = await engine.setup();
    if (native) await seed();
    else checkTrigger(statements);
    await engine.start();
    const maya = await connectClient(engine, { viewer: "maya", claims: [admin(false)] });
    clients.push(maya);
    const sam = await connectClient(engine, { viewer: "sam", claims: [admin(true)] });
    clients.push(sam);
    await checkRole(maya, false);
    await checkRole(sam, true);
    if (!native) await checkSql(maya, sam);
    await checkOffline(maya, sam);
    await checkConflicts(maya, sam);
    await checkTransports();
    console.log(`Postgres ${setup}: setup, claims, reads, writes, ${native ? "" : "SQL commit/rollback, "}offline, conflicts, HTTP and WebSocket passed.`);
  } finally {
    for (const client of clients) client.disconnect();
    await engine.close();
  }
}
