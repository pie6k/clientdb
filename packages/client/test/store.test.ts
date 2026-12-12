import { describe, expect, expectTypeOf, it } from "vitest";
import { createDatabaseClient, Model } from "@clientdb/client";
import { issuesSchema } from "@clientdb/fixtures";
import { ids, setup, testReactivity } from "./helpers";

class Issue extends Model(issuesSchema, "issue") {
  get isMine() {
    return this.assigneeId === ids.alice;
  }
  rename(title: string) {
    return this.update({ title });
  }
}

describe("entities and relations", () => {
  it("exposes typed fields, forward relations and inverse collections", () => {
    const { db, seeded } = setup();
    const issue = db.issue.get(seeded.issueRows[0]!.id)!;
    expect(issue.title).toBe("Issue 0");
    expect(issue.team.name).toBe("A");
    expect(issue.assignee?.name).toBe("Alice");
    expect(db.team.get(ids.teamA)!.issues.count).toBe(3);
    expect(db.user.get(ids.alice)!.assignedIssues.all.map((i) => i.id)).toEqual([issue.id]);
    expectTypeOf(issue.title).toEqualTypeOf<string>();
    expectTypeOf(issue.assignee).toMatchTypeOf<{ name: string } | null>();
    expectTypeOf(issue.team.name).toEqualTypeOf<string>();
  });

  it("refreshes an observed relation when the target disappears and returns, not for other rows", () => {
    const { db } = setup();
    const issue = db.issue.where({ assigneeId: ids.alice }).first!;
    const names: (string | undefined)[] = [];
    const stop = db.$effect(() => {
      names.push(issue.assignee?.name);
    });
    db.$receive({ syncId: "1", actions: [{ type: "delete", model: "user", id: ids.bob, stamp: 1 }] });
    expect(names).toEqual(["Alice"]);
    db.$receive({ syncId: "2", actions: [{ type: "delete", model: "user", id: ids.alice, stamp: 2 }] });
    expect(names).toEqual(["Alice", undefined]);
    db.$receive({ syncId: "3", actions: [{ type: "upsert", model: "user", id: ids.alice, stamp: 3, row: [ids.alice, "Alice"] }] });
    expect(names).toEqual(["Alice", undefined, "Alice"]);
    stop();
  });

  it("returns the same instance per row and lazily hydrates", () => {
    const { db, seeded } = setup();
    const row = db.$view.replica.tables.issue!.rows.get(seeded.issueRows[1]!.id)!;
    const entity = () => (row.slot as { entity?: object } | undefined)?.entity;
    expect(entity()).toBeUndefined();
    const a = db.issue.get(row.id);
    expect(db.issue.get(row.id)).toBe(a);
    expect(entity()).toBe(a);
  });

  it("uses custom classes that extend the generated base", () => {
    const { server, seeded } = setup();
    const db = createDatabaseClient({ schema: issuesSchema, models: { issue: Issue }, transport: server.connect(() => {}), reactivity: testReactivity });
    db.$view.setSession({ viewer: { model: "user", id: ids.alice }, claims: {}, readOnly: false });
    db.$ingest("issue", server.snapshot("issue"));
    const issue = db.issue.get(seeded.issueRows[0]!.id)!;
    expect(issue).toBeInstanceOf(Issue);
    expect(issue.isMine).toBe(true);
    issue.rename("Renamed");
    expect(issue.title).toBe("Renamed");
    expectTypeOf(issue).toEqualTypeOf<Issue>();
    class NotAModel {}
    expect(() => createDatabaseClient({ schema: issuesSchema, network: false, models: { issue: NotAModel as never } })).toThrow(/must extend/);
  });

  it("refuses direct construction", () => {
    const Base = Model(issuesSchema, "issue");
    expect(() => new Base()).toThrow(/created by the client/);
  });
});

describe("collections", () => {
  it("filters, sorts, limits and counts using indexes", () => {
    const { db } = setup({ issueCount: 10 });
    const team = db.team.get(ids.teamA)!;
    expect(team.issues.where({ hidden: false }).count).toBe(10);
    const sorted = team.issues.orderBy("updatedAt", "desc").limit(3).all.map((i) => i.title);
    expect(sorted).toEqual(["Issue 9", "Issue 8", "Issue 7"]);
    expect(db.issue.where({ teamId: ids.teamB }).isEmpty).toBe(true);
    expect(db.issue.where({ title: ["Issue 1", "Issue 2"] }).count).toBe(2);
    expect(db.issue.where((i) => i.title.endsWith("5")).first?.title).toBe("Issue 5");
    expect([...team.issues].length).toBe(10);
  });

  it("agrees on the visible window before, during and after observation", () => {
    const { db } = setup({ issueCount: 5 });
    const issues = db.team.get(ids.teamA)!.issues.where({ hidden: false });
    const newest = issues.orderBy("updatedAt", "desc").first!;
    expect(newest.title).toBe("Issue 4");
    newest.hidden = true;
    for (const query of [issues, issues.orderBy("updatedAt", "desc"), issues.orderBy("hidden"), issues.where({ title: "missing" })]) {
      const matches = query.all;
      for (const limit of [0, 1, 3, 10]) {
        const page = query.limit(limit);
        const check = () => {
          const rows = page.all;
          expect(rows.length).toBe(Math.min(limit, matches.length));
          expect(page.first).toBe(rows[0] ?? null);
          expect(page.count).toBe(rows.length);
          expect(page.isEmpty).toBe(rows.length === 0);
        };
        expect(page.first).toBe(limit ? matches[0] ?? null : null);
        check();
        const stop = db.$reactivity.effect(() => void page.all);
        check();
        stop();
        check();
      }
    }
  });

  it("memoizes derived collections with plain filters", () => {
    const { db } = setup();
    expect(db.issue.where({ hidden: false })).toBe(db.issue.where({ hidden: false }));
    expect(db.issue.orderBy("title")).toBe(db.issue.orderBy("title"));
  });

  it("re-runs observers only for relevant changes", () => {
    const { db, seeded } = setup({ issueCount: 5 });
    const team = db.team.get(ids.teamA)!;
    const visible = team.issues.where({ hidden: false });
    let countRuns = 0;
    const dispose = db.$reactivity.effect(() => {
      void visible.count;
      countRuns++;
    });
    const issue = db.issue.get(seeded.issueRows[0]!.id)!;
    issue.title = "Changed title";
    expect(countRuns).toBe(1);
    issue.hidden = true;
    expect(countRuns).toBe(2);
    expect(visible.count).toBe(4);
    dispose();
  });

  it("tracks single fields of single entities", () => {
    const { db, seeded } = setup();
    const a = db.issue.get(seeded.issueRows[0]!.id)!;
    const b = db.issue.get(seeded.issueRows[1]!.id)!;
    let runs = 0;
    const dispose = db.$reactivity.effect(() => {
      void a.title;
      runs++;
    });
    b.title = "other";
    a.hidden = true;
    expect(runs).toBe(1);
    a.title = "mine";
    expect(runs).toBe(2);
    dispose();
  });
});
