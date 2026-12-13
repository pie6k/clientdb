/** Compiled and run in each generated landing app by `yarn docs:check snippets`. */
import assert from "node:assert/strict";
import { basename } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { expectTypeOf } from "expect-type";
import { createDatabaseClient } from "@clientdb/client";
import { clientHeaders } from "@clientdb/core";
import { connectClient, createSession, type ConnectedClient } from "@clientdb/server";
import { GET, POST } from "@/app/api/sync/[...path]/route";
import { byline, tasks } from "@/relations";
import { engine } from "@/sync/engine";
import { schema } from "@/sync/schema";
import { details } from "@/sync/types";
import { openThread } from "@/thread";
import { setupStatements } from "../../../packages/server/src/pg/setup";
import { files, roles } from "../../../web/components/marketing/snippets";

const setup = basename(import.meta.dirname);
const native = setup === "landing-native";
const eager = setup === "landing-eager";
type Client = ConnectedClient<typeof schema>;

expectTypeOf<ReturnType<typeof details>>().toEqualTypeOf<{ title: string; done: boolean; projectId: string }>();
assert.equal(engine.tables.kind, native ? "native" : "external");
assert.equal(engine.tables.sql("todo").table, native ? '"m_todo"' : '"Todo"');
assert.deepEqual([...schema.meta.user.fieldNames].sort(), ["id", "name"]);
assert.equal(schema.meta.comment.load, eager ? "eager" : "lazy");
if (setup === "landing-prisma") {
  const statements = await setupStatements(engine.setupInput(), null);
  const trigger = statements.find((sql) => sql.includes('AFTER UPDATE ON "Todo"'));
  assert.equal(files.trigger.code.replace(/\s+/g, " "), `${trigger};`);
}

async function seed() {
  const insert = (model: string, row: Record<string, unknown>) => engine.tables.insert(engine.pool, "default", model, row);
  for (const [id, name] of [["maya", "Maya"], ["sam", "Sam"], ["guest", "Guest"]] as const) {
    if (native) await insert("user", { id, name });
    else await engine.pool.query(`INSERT INTO "User" (id, name, email, "passwordHash") VALUES ($1, $2, $3, 'omitted')`, [id, name, `${id}@example.org`]);
  }
  await insert("project", { id: "site", name: "Website", inviteCode: "example" });
  await insert("member", { id: "m1", projectId: "site", userId: "maya", role: "member" });
  await insert("member", { id: "m2", projectId: "site", userId: "sam", role: "admin" });
  await insert("todo", { id: "docs", projectId: "site", authorId: "maya", title: "Update docs", done: false });
  await insert("todo", { id: "release", projectId: "site", authorId: "sam", title: "Publish package", done: false });
  await insert("comment", { id: "one", todoId: "docs", body: "Add examples." });
  await insert("comment", { id: "two", todoId: "docs", body: "Reviewed." });
  await insert("comment", { id: "three", todoId: "release", body: "Tests passed." });
}

async function checkRole({ db }: Client, viewer: string, name: string) {
  const project = db.project.get("site");
  assert.equal(db.todo.count, project ? 2 : 0);
  if (project) {
    assert.equal(project.name, "Website");
    assert.equal(project.inviteCode, viewer === "sam" ? "example" : undefined);
    assert.deepEqual(tasks(project).map((todo) => todo.id).sort(), ["docs", "release"]);
    const docs = db.todo.get("docs")!;
    const release = db.todo.get("release")!;
    assert.deepEqual(byline(docs), { project: "Website", author: "Maya" });
    assert.deepEqual(byline(release), { project: "Website", author: "Sam" });
    assert.deepEqual(details(docs), { title: "Update docs", done: false, projectId: "site" });
    assert.deepEqual(details(release), { title: "Publish package", done: false, projectId: "site" });
    assert.equal(docs.comments.status === "complete", eager);
    assert.equal((await openThread(docs)).length, 2);
    assert.equal((await openThread(docs)).length, 2);
    assert.equal((await openThread(release)).length, 1);
  } else {
    await db.comment.preload();
    assert.equal(db.comment.count, 0);
  }

  // Go through the engine even when there is no local row to edit.
  async function update(data: Record<string, unknown>) {
    const result = await engine.mutate({ session: createSession(viewer), clientId: viewer }, {
      clientId: viewer, clientTransactionId: crypto.randomUUID(),
      operations: [{ type: "update", model: "todo", id: "docs", data }],
    });
    return result.ok;
  }
  assert.equal(await update({ authorId: "sam" }), false);
  const edit = await update({ done: true });
  assert.equal(await update({ title: "Revised" }), edit);
  if (edit) assert.ok(await update({ title: "Update docs", done: false }));
  await engine.idle();
  return { name, project: !!project, inviteCode: project?.inviteCode === "example", edit };
}

async function checkSql(maya: Client, sam: Client, guest: Client) {
  const open = () => [maya, sam, guest].map(({ db }) => db.todo.where({ projectId: "site", done: false }).count);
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
      assert.deepEqual(open(), [2, 2, 0]);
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
    assert.deepEqual(open(), committed ? [1, 1, 0] : [2, 2, 0]);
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
        assert.deepEqual(details(db.todo.get("docs")!), { title, done: !same, projectId: "site" });
        assert.equal(db.$pendingCount, 0);
      }
      const stored = await engine.tables.get(engine.pool, "default", "todo", "docs", null);
      assert.deepEqual([stored?.title, stored?.done], [title, !same]);
      await maya.db.todo.get("docs")!.update({ title: "Update docs", done: false }).confirmed;
      await engine.idle();
    }
  }
}

async function checkTransports(sam: Client) {
  const url = "http://app.test/api/sync";
  const headers = clientHeaders({ schema: schema.id, clientId: "signed-out" });
  assert.equal((await GET(new Request(`${url}/bootstrap`, { headers }))).status, 401);
  let loads = 0;
  const http = createDatabaseClient({
    schema, url, token: () => "fixture",
    fetch: (input, init) => {
      const request = new Request(input, init);
      if (request.url.includes("/partial")) loads++;
      return request.method === "POST" ? POST(request) : GET(request);
    },
  });
  const { server, sync } = await import("@/server");
  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const live = createDatabaseClient({ schema, url: `http://127.0.0.1:${address.port}/api/sync`, live: true, token: () => "fixture" });
    try {
      await Promise.all([http.$ready(), live.$ready()]);
      const requests = [loads];
      for (const id of ["docs", "docs", "release"]) {
        await openThread(http.todo.get(id)!);
        requests.push(loads);
      }
      assert.deepEqual(requests, eager ? [0, 0, 0, 0] : [0, 1, 1, 2]);
      await sam.db.todo.get("docs")!.update({ done: true }).confirmed;
      const deadline = Date.now() + 5000;
      while (!live.todo.get("docs")!.done) {
        assert.ok(Date.now() < deadline, "No live update on the Node connection");
        await delay(10);
      }
      assert.equal(http.todo.get("docs")!.done, false);
      await http.$sync();
      assert.equal(http.todo.get("docs")!.done, true);
    } finally {
      await live.$close();
    }
  } finally {
    await http.$close();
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
    else assert.ok(statements.some((sql) => sql.includes('AFTER UPDATE ON "Todo"')));
    await engine.start();
    const actual = [];
    for (const [viewer, name] of [["maya", "Member"], ["sam", "Admin"], ["guest", "Non-member"]] as const) {
      const client = await connectClient(engine, { viewer });
      clients.push(client);
      actual.push(await checkRole(client, viewer, name));
    }
    assert.deepEqual(actual, roles);
    const [maya, sam, guest] = clients;
    assert.ok(maya && sam && guest);
    if (!native) await checkSql(maya, sam, guest);
    await checkOffline(maya, sam);
    await checkConflicts(maya, sam);
    await checkTransports(sam);
    console.log(`Postgres ${setup}: setup, roles, reads, ${native ? "" : "SQL commit/rollback, "}offline, conflicts and transports passed.`);
  } finally {
    for (const client of clients) client.disconnect();
    await engine.close();
  }
}
