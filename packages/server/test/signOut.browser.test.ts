import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";
import { afterAll, afterEach, beforeAll, expect, it } from "vitest";
import { issuesSchema } from "@clientdb/fixtures";
import { generateId } from "@clientdb/schema";
import { createSyncServer, type SyncEngine } from "@clientdb/server";
import { issuesPermissions } from "./issuesPermissions";
import { describePg, freshEngine } from "./pg";

/** In a real browser, under React: signing out and in as someone else, without a reload, shows only their data. */

const ids = { alice: generateId(), bob: generateId(), aliceTeam: generateId(), bobTeam: generateId() };
const tenant = "browser";

async function seed(engine: SyncEngine) {
  const issue = (teamId: string, title: string) => {
    const id = generateId();
    return { type: "create" as const, model: "issue", id, data: { id, teamId, title, hidden: false, assigneeId: null, updatedAt: 1, archivedAt: null, archivedBy: null } };
  };
  await engine.systemWrite(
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
  await engine.idle();
}

const viewerOf = (cookie: string | undefined) => /(?:^|;\s*)viewer=([^;]+)/.exec(cookie ?? "")?.[1] ?? null;

describePg("sign out and in as someone else (Chromium, React)", () => {
  const cleanups: (() => Promise<void> | void)[] = [];
  let browser: Browser;
  let script: string;

  beforeAll(async () => {
    const bundled = await build({
      entryPoints: [fileURLToPath(new URL("./browser/signOutApp.tsx", import.meta.url))],
      bundle: true,
      format: "esm",
      platform: "browser",
      define: { "process.env.NODE_ENV": '"production"' },
      write: false,
      logLevel: "silent",
    });
    script = bundled.outputFiles[0]!.text;
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser?.close();
  });
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
  });

  async function open(): Promise<Page> {
    const env = await freshEngine(issuesSchema, issuesPermissions);
    cleanups.push(env.close);
    await seed(env.engine);
    const sync = createSyncServer(env.engine, {
      start: false,
      session: (request) => {
        const headers = request.headers as { get?(name: string): string | null; cookie?: string };
        const viewer = viewerOf(typeof headers.get === "function" ? (headers.get("cookie") ?? undefined) : headers.cookie);
        return viewer ? { viewer, tenant } : null;
      },
    });
    const server: Server = createServer((req, res) =>
      sync.middleware(req, res, () => {
        if (req.url === "/") res.writeHead(200, { "content-type": "text/html" }).end('<!doctype html><div id="root"></div><script type="module" src="/app.js"></script>');
        else if (req.url === "/app.js") res.writeHead(200, { "content-type": "text/javascript" }).end(script);
        else res.writeHead(404).end();
      }),
    );
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    cleanups.push(() => new Promise<void>((resolve) => server.close(() => resolve())));
    cleanups.push(() => sync.close());
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const context = await browser.newContext();
    cleanups.push(() => context.close());
    await context.addCookies([{ name: "viewer", value: ids.bob, url: origin }]);
    const page = await context.newPage();
    page.on("pageerror", (error) => console.error("page error:", error.message));
    await page.goto(origin);
    return page;
  }

  type Shown = { viewer: string | null; issues: string[] };
  const shown = (page: Page) => page.evaluate(() => (window as unknown as { shown(): Shown }).shown());
  const memory = (page: Page) => page.evaluate(() => (window as unknown as { memory(): Shown }).memory());
  /** What the page shows and holds once it shows `expected`, or after 5 s (the assertion then reports the difference). */
  const shows = async (page: Page, expected: Shown) => {
    await page.waitForFunction((want) => JSON.stringify((window as unknown as { shown(): Shown }).shown()) === want, JSON.stringify(expected), { timeout: 5_000 }).catch(() => {});
    return { shown: await shown(page), memory: await memory(page) };
  };

  it("shows nothing of the previous viewer after $clear(), then only the new viewer's data", { timeout: 30_000 }, async () => {
    const page = await open();
    const bob = { viewer: ids.bob, issues: ["Bob's issue · Bob's team"] };
    expect(await shows(page, bob)).toEqual({ shown: bob, memory: { viewer: ids.bob, issues: ["Bob's issue"] } });

    // The components re-render while $clear() runs and read again, which starts the client again.
    await page.evaluate(() => (window as unknown as { signOut(): Promise<void> }).signOut());
    await page.waitForTimeout(300);
    expect({ shown: await shown(page), memory: await memory(page) }).toEqual({ shown: { viewer: "none", issues: [] }, memory: { viewer: null, issues: [] } });

    await page.evaluate((viewer) => (window as unknown as { signIn(viewer: string): Promise<void> }).signIn(viewer), ids.alice);
    const alice = { viewer: ids.alice, issues: ["Alice's issue · Alice's team"] };
    expect(await shows(page, alice)).toEqual({ shown: alice, memory: { viewer: ids.alice, issues: ["Alice's issue"] } });
  });
});
