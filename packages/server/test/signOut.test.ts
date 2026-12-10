import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, expect, it } from "vitest";
import { createDatabaseClient, createMemoryLocks, indexedDb } from "@clientdb/client";
import { issuesSchema } from "@clientdb/fixtures";
import { generateId } from "@clientdb/schema";
import { createSyncServer, requestToken } from "@clientdb/server";
import { issuesPermissions } from "./issuesPermissions";
import { describePg, freshEngine } from "./pg";

const ids = { alice: generateId(), bob: generateId(), aliceTeam: generateId(), bobTeam: generateId() };
const tenant = "sign-out";

const until = async (predicate: () => boolean, timeoutMs = 5000) => {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error("timed out waiting for condition");
    await new Promise((r) => setTimeout(r, 5));
  }
};

const issue = (teamId: string, title: string) => {
  const id = generateId();
  return { type: "create" as const, model: "issue", id, data: { id, teamId, title, hidden: false, assigneeId: null, updatedAt: 1, archivedAt: null, archivedBy: null } };
};

describePg("sign out ($clear()) and sign in as someone else", () => {
  const cleanups: (() => Promise<void> | void)[] = [];
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
  });

  for (const storage of ["memory", "indexedDb"] as const) {
    it(`an answer for the previous viewer arriving after $clear() changes nothing (${storage})`, async () => {
      const env = await freshEngine(issuesSchema, issuesPermissions);
      cleanups.push(env.close);
      await env.engine.systemWrite(
        [
          { type: "create", model: "user", id: ids.alice, data: { id: ids.alice, name: "Alice" } },
          { type: "create", model: "user", id: ids.bob, data: { id: ids.bob, name: "Bob" } },
          { type: "create", model: "team", id: ids.aliceTeam, data: { id: ids.aliceTeam, name: "Alice's team" } },
          { type: "create", model: "team", id: ids.bobTeam, data: { id: ids.bobTeam, name: "Bob's team" } },
          { type: "create", model: "teamMember", id: generateId(), data: { id: generateId(), userId: ids.alice, teamId: ids.aliceTeam, role: "member" } },
          { type: "create", model: "teamMember", id: generateId(), data: { id: generateId(), userId: ids.bob, teamId: ids.bobTeam, role: "member" } },
          issue(ids.aliceTeam, "Alice's issue"),
          issue(ids.bobTeam, "Bob's issue"),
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

      // Pull answers wait here (complete, as the server sent them) while `held` is set.
      let held: Promise<void> | null = null;
      let release = () => {};
      let heldPulls = 0;
      const holdingFetch: typeof fetch = async (input, init) => {
        const response = await fetch(input, init);
        if (held && String(input).includes("/pull")) {
          heldPulls++;
          await held;
        }
        return response;
      };
      const idb = new IDBFactory();
      const name = `clientdb:${tenant}`;
      let viewer = ids.bob;
      const db = createDatabaseClient({
        schema: issuesSchema,
        url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/sync`,
        token: () => viewer,
        fetch: holdingFetch,
        live: false,
        ...(storage === "indexedDb" ? { storage: indexedDb({ name, indexedDB: idb }), multiTab: { name: `tabs-${generateId()}`, locks: createMemoryLocks() } } : {}),
      });
      cleanups.push(() => db.$close());
      const shown: string[] = [];
      cleanups.push(db.$effect(() => void shown.push(`${db.$viewerId === ids.bob ? "Bob" : db.$viewerId === ids.alice ? "Alice" : "nobody"}: ${db.issue.all.map((i) => i.title).join(", ")}`)));
      await db.$ready();
      expect(shown.at(-1)).toBe("Bob: Bob's issue");

      // Bob's client is pulling a new issue of his when he signs out.
      await env.engine.systemWrite([issue(ids.bobTeam, "Bob's second issue")], { tenant });
      await env.engine.idle();
      held = new Promise<void>((resolve) => (release = resolve));
      const syncing = db.$sync();
      await until(() => heldPulls === 1);
      await db.$clear();
      expect(shown.at(-1)).toBe("nobody: ");

      release();
      held = null;
      // The cancelled pull's caller doesn't hang.
      await syncing;
      await new Promise((r) => setTimeout(r, 100));
      expect(shown.at(-1)).toBe("nobody: ");
      expect(db.$viewerId).toBeNull();
      if (storage === "indexedDb") {
        const stored = indexedDb({ name, indexedDB: idb })(issuesSchema, { load: "schema" });
        expect(await stored.load()).toBeNull();
        await stored.close();
      }

      viewer = ids.alice;
      await db.$ready();
      await until(() => shown.at(-1) === "Alice: Alice's issue");
      expect(shown.filter((line) => line.startsWith("Alice") && line.includes("Bob"))).toEqual([]);
    });
  }
});
