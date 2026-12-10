import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, expect, it } from "vitest";
import { createDatabaseClient, createMemoryLocks, indexedDb, type TabLocks } from "@clientdb/client";
import { issuesSchema } from "@clientdb/fixtures";
import { generateId } from "@clientdb/schema";
import { createSyncServer, requestToken } from "@clientdb/server";
import { issuesPermissions } from "./issuesPermissions";
import { describePg, freshEngine } from "./pg";

const ids = { bob: generateId(), team: generateId() };
const tenant = "follower-sync";

const until = async (predicate: () => boolean, timeoutMs = 5000) => {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error("timed out waiting for condition");
    await new Promise((r) => setTimeout(r, 5));
  }
};

const issue = (title: string) => {
  const id = generateId();
  return { type: "create" as const, model: "issue", id, data: { id, teamId: ids.team, title, hidden: false, assigneeId: null, updatedAt: 1, archivedAt: null, archivedBy: null } };
};

/** Tabs' Web Locks, granted in request order, each only once the test calls `grant()`. */
function heldLocks(): TabLocks & { grant(): void } {
  const locks = createMemoryLocks();
  const gates: (() => void)[] = [];
  let granted = 0;
  return {
    request(name, callback) {
      const gate = new Promise<void>((resolve) => gates.push(resolve));
      if (gates.length <= granted) gates[gates.length - 1]!();
      return locks.request(name, async () => {
        await gate;
        return callback();
      });
    },
    grant() {
      gates[granted++]?.();
    },
  };
}

describePg("$sync() in a follower tab resolves across a change of leader", () => {
  const cleanups: (() => Promise<void> | void)[] = [];
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
  });

  async function boot() {
    const env = await freshEngine(issuesSchema, issuesPermissions);
    cleanups.push(env.close);
    await env.engine.systemWrite(
      [
        { type: "create", model: "user", id: ids.bob, data: { id: ids.bob, name: "Bob" } },
        { type: "create", model: "team", id: ids.team, data: { id: ids.team, name: "T" } },
        { type: "create", model: "teamMember", id: generateId(), data: { id: generateId(), userId: ids.bob, teamId: ids.team, role: "member" } },
        issue("First"),
      ],
      { tenant },
    );
    await env.engine.idle();
    const sync = createSyncServer(env.engine, { session: (request) => ({ viewer: requestToken(request), tenant }) });
    const server: Server = createServer();
    sync.attach(server);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    cleanups.push(() => new Promise<void>((resolve) => server.close(() => resolve())));
    cleanups.push(() => sync.close());
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/sync`;
    const idb = new IDBFactory();
    const multiTab = { name: `tabs-${generateId()}`, locks: heldLocks() };
    /** Pull answers wait while `pulls.held` is set. */
    const pulls = { held: null as Promise<void> | null, count: 0 };
    const holdingFetch: typeof fetch = async (input, init) => {
      const response = await fetch(input, init);
      if (pulls.held && String(input).includes("/pull")) {
        pulls.count++;
        await pulls.held;
      }
      return response;
    };
    const tab = () => {
      const db = createDatabaseClient({ schema: issuesSchema, url, token: () => ids.bob, fetch: holdingFetch, live: false, syncOnLoad: false, storage: indexedDb({ name: `clientdb:${tenant}`, indexedDB: idb }), multiTab });
      cleanups.push(() => db.$close());
      return db;
    };
    const write = async (title: string) => {
      await env.engine.systemWrite([issue(title)], { tenant });
      await env.engine.idle();
    };
    return { tab, locks: multiTab.locks, pulls, write };
  }

  it("a tab that becomes the leader answers the $sync() it asked as a follower", async () => {
    const { tab, locks, write } = await boot();
    const only = tab();
    await only.$ready();
    expect(only.$role).toBe("follower");

    await write("Written before the sync");
    let synced = false;
    void only.$sync().then(() => (synced = true));
    locks.grant();
    await until(() => synced);
    expect(only.$role).toBe("leader");
    expect(only.issue.all.map((i) => i.title)).toContain("Written before the sync");
  });

  it("a follower's $sync() the closing leader didn't answer is answered by the next leader", async () => {
    const { tab, locks, pulls, write } = await boot();
    const leader = tab();
    await leader.$ready();
    locks.grant();
    await until(() => leader.$role === "leader");
    await leader.$sync();
    const next = tab();
    await next.$ready();
    const asking = tab();
    await asking.$ready();

    // The leader is pulling for the follower when it closes: its answer never comes.
    await write("Written before the sync");
    let release = () => {};
    pulls.held = new Promise<void>((resolve) => (release = resolve));
    let synced = false;
    void asking.$sync().then(() => (synced = true));
    await until(() => pulls.count === 1);
    await leader.$close();
    pulls.held = null;
    release();

    locks.grant();
    await until(() => next.$role === "leader");
    await until(() => synced);
    expect(asking.$role).toBe("follower");
    await until(() => asking.issue.all.some((i) => i.title === "Written before the sync"));
  });
});
