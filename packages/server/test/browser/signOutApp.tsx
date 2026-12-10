// The page of signOut.browser.test.ts: the quick-start client (IndexedDB, tabs sharing one connection) under React.
import { createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { createDatabaseClient, indexedDb } from "@clientdb/client";
import { issuesSchema } from "@clientdb/fixtures";
import { DatabaseProvider, live, useLive } from "@clientdb/react";

const db = createDatabaseClient({
  schema: issuesSchema,
  url: "/api/sync",
  storage: indexedDb({ name: "sign-out-test" }),
  reconnect: { minDelayMs: 50, maxDelayMs: 500 },
});

type Issue = NonNullable<ReturnType<typeof db.issue.get>>;

const IssueRow = live(({ issue }: { issue: Issue }) => h("li", { className: "issue" }, `${issue.title} · ${issue.team.name}`));

function Issues() {
  const issues = useLive(() => db.issue.orderBy("updatedAt", "desc").limit(50).all);
  const viewer = useLive(() => db.$viewerId);
  return h("div", null, h("p", { id: "viewer" }, viewer ?? "none"), h("ul", null, issues.map((issue) => h(IssueRow, { key: issue.id, issue }))));
}

createRoot(document.getElementById("root")!).render(h(DatabaseProvider, { db, ready: true, fallback: h("p", null, "Loading") }, h(Issues)));

Object.assign(window, {
  shown: () => ({ viewer: document.getElementById("viewer")?.textContent ?? null, issues: [...document.querySelectorAll(".issue")].map((li) => li.textContent) }),
  memory: () => ({ viewer: db.$viewerId, issues: db.issue.all.map((issue) => issue.title) }),
  signOut: async () => {
    document.cookie = "viewer=; max-age=0";
    await db.$clear();
  },
  signIn: async (viewer: string) => {
    document.cookie = `viewer=${viewer}`;
    await db.$sync();
  },
});
