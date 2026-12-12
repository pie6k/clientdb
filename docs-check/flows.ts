/** Run the guide code together, with the schema readers actually start from.
 * Run after Prisma generation with `yarn node --import tsx docs-check/flows.ts`.
 * CLIENTDB_TEST_PG enables the database cases, each in a disposable database.
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import pg from "pg";
import { createTestClient } from "@clientdb/client/testing";
import { compilePlan, defineModelRules, definePermissions, type RuleSet } from "@clientdb/server";
import { testEngine } from "@clientdb/server/testing";
import { markdownSnippets } from "./check";

const directory = join(import.meta.dirname, ".out/flows");
mkdirSync(directory, { recursive: true });

function snippet(page: string, containing: string) {
  const file = join(import.meta.dirname, "../web/content/docs", page + ".mdx");
  const matches = markdownSnippets(file, "todo").filter(({ code }) => code.includes(containing));
  assert.equal(matches.length, 1, `Expected one ${containing} example in ${page}`);
  return matches[0]!.code;
}

// Resolve the guide's @/sync imports to sibling modules. Never change the snippet logic.
async function load(name: string, code: string, schema = "schema") {
  const file = join(directory, name + ".ts");
  writeFileSync(file, code
    .replaceAll('"@/sync/schema"', `"./${schema}"`)
    .replaceAll('"@/sync/', '"./')
    .replaceAll('"@/generated/', '"../../apps/todo/src/generated/'));
  return import(pathToFileURL(file).href);
}

const { schema } = await load("schema", snippet("schema/index", "export const schema") + "\nexport { user, member, todo };");
await load("permissions", snippet("server/permissions", "export const permissions"));
const access = await load("access", snippet("server/permissions", "checkProjectAccess"));
await access.checkProjectAccess();
for (const check of ["checkConfirmation", "checkRollback", "checkReconnect"]) {
  const example = await load(check, snippet("guides/testing", check));
  await example[check]();
}

const connection = await load("db", "export let db; export function connect(client) { db = client; }");
const { db } = createTestClient(schema, {
  load: "all",
  seed: { todo: [{ id: "review", title: "Review", done: false, projectId: "launch", authorId: "alice" }] },
});
connection.connect(db);
const { traceCompletion } = await load("trace", snippet("troubleshooting", "traceCompletion"));
const counts: number[] = [];
const log = console.log;
try {
  console.log = (sample) => counts.push(sample.pending);
  await traceCompletion("review");
} finally {
  console.log = log;
}
assert.deepEqual(counts, [0, 1, 0]);
console.log("Checklist permissions, loopback tests and pending counts 0 → 1 → 0 passed.");

const recipes = "guides/permission-recipes";
await load("project", snippet(recipes, "export const project ="));
await load("block", snippet(recipes, "export const block ="));
await load("extended", `
  import { createSchema } from "@clientdb/schema";
  import { user, member, todo } from "./schema";
  import { project } from "./project";
  import { block } from "./block";
  export const schema = createSchema({ user, project, member, todo, block });
`);
await load("prisma", snippet(recipes, "fromPrisma"));
const groups = await load("groups", snippet("server/access-plan", "definePermissions"));
const roles = await load("roles", snippet(recipes, "export const projectRules"), "extended");
const deny = await load("deny", snippet(recipes, "const blocked"), "extended");
const prismaRoles = await load("prismaRoles", snippet(recipes, "export const projectRules"), "prisma");
const search = await load("search", snippet("client/queries", "export const todoRules"), "extended");
const reference = await load("reference", snippet("reference/permissions", "export const todoRules"), "extended");
function policy(project: RuleSet, task: RuleSet) {
  const { schema } = project;
  return definePermissions(schema, [
    defineModelRules(schema, "user", { read: (user, $) => user.id!.is($.viewer.id) }),
    defineModelRules(schema, "member", { read: (member, $) => $.canRead(member.project!) }),
    ...(schema.meta.block ? [deny.blockRules] : []),
    project,
    task,
  ], { strict: true });
}
const restricted = policy(roles.projectRules, deny.taskRules);
const grants = [policy(roles.projectRules, search.todoRules), policy(roles.projectRules, reference.todoRules)];
const prismaSearch = await load("prismaSearch", snippet("client/queries", "export const todoRules"), "prisma");
for (const permissions of [groups.permissions, restricted, ...grants, policy(prismaRoles.projectRules, prismaSearch.todoRules)]) {
  compilePlan(permissions.schema, permissions);
}

async function isolated(run: (url: string) => Promise<void>) {
  const url = new URL(process.env.CLIENTDB_TEST_PG!);
  const admin = new pg.Client({ connectionString: url.href });
  const name = `docs_${crypto.randomUUID().replaceAll("-", "")}`;
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE ${name}`);
    url.pathname = `/${name}`;
    try {
      await run(url.href);
    } finally {
      await admin.query(`DROP DATABASE ${name}`);
    }
  } finally {
    await admin.end();
  }
}

if (process.env.CLIENTDB_TEST_PG) {
  // Don't let an unrelated migration URL override the disposable database.
  delete process.env.DIRECT_URL;
  const { checkRemoval } = await load("removal", snippet("guides/testing", "checkRemoval"));
  await isolated(checkRemoval);
  console.log("Membership: Launch / Launch → Launch / undefined.");

  const { searchTitles } = await load("titles", snippet("client/queries", "function searchTitles"));
  const { projectSearch } = await load("scoped", snippet("reference/queries", "function projectSearch"));
  for (const permissions of [restricted, groups.permissions, ...grants]) {
    await isolated(async (database) => {
      const testing = await testEngine({ permissions, database });
      try {
        const { system } = testing;
        assert.ok(system.project && system.user && system.member && system.todo);
        // Gaining access can start another request after the token change was delivered.
        async function revalidated(visible: () => boolean) {
          const deadline = Date.now() + 3000;
          while (!visible()) {
            assert.ok(Date.now() < deadline, "Newly readable rows did not arrive");
            await testing.settled();
          }
        }
        const explicit = permissions === groups.permissions;
        await system.project.create({ id: "launch", name: "Launch", ...(!explicit && { inviteCode: "abc" }) });
        for (const id of ["alice", "bob"]) {
          await system.user.create({ id, name: id, email: `${id}@example.com` });
          await system.member.create({ id, userId: id, projectId: "launch", role: id === "bob" ? "admin" : "member" });
        }
        if (explicit || permissions === restricted) {
          const { db: alice } = await testing.connect("alice", { load: "all" });
          const { db: bob } = await testing.connect("bob", { load: "all" });
          assert.ok(alice.project && bob.project && alice.todo && bob.todo);
          if (explicit) {
            for (const [role, expected] of [["member", 0], ["admin", 1], ["member", 0]] as const) {
              await system.member.update("alice", { role });
              if (expected) await revalidated(() => alice.project!.count === 1 && bob.project!.count === 1);
              assert.deepEqual([alice.project.count, bob.project.count], [expected, expected]);
            }
          } else {
            assert.ok(system.block);
            assert.equal(alice.project.get("launch")!.inviteCode, undefined);
            assert.equal(bob.project.get("launch")!.inviteCode, "abc");
            await system.project.update("launch", { inviteCode: null });
            assert.equal(bob.project.get("launch")!.inviteCode, null);
            assert.equal(alice.project.get("launch")!.inviteCode, undefined);
            await system.member.update("bob", { role: "member" });
            assert.equal(bob.project.get("launch")!.inviteCode, undefined);
            await system.todo.create({ id: "proof", title: "Proof", projectId: "launch", authorId: "alice" });
            assert.equal(bob.todo.count, 1);
            await system.block.create({ id: "hide", userId: "bob", todoId: "proof" });
            assert.deepEqual([alice.todo.count, bob.todo.count, bob.project.count], [1, 0, 1]);
            assert.deepEqual([alice.block!.count, bob.block!.count], [0, 0]);
            await system.block.delete("hide");
            await revalidated(() => bob.todo!.count === 1);
            assert.equal(bob.todo.count, 1);
          }
        } else {
          for (let index = 0; index < 23; index++) {
            await system.todo.create({ title: `Task: Review ${index}`, authorId: "alice", projectId: "launch" });
          }
          await system.todo.create({ title: "Unrelated", authorId: "alice", projectId: "launch" });
          const client = await testing.connect("alice");
          connection.connect(client.db);
          const results = searchTitles("review");
          await results.preload();
          assert.deepEqual([results.count, results.hasMore], [20, true]);
          await results.loadMore();
          assert.deepEqual([results.count, results.hasMore], [23, false]);
          const scoped = projectSearch("launch", "review").search;
          await scoped.preload();
          assert.equal(scoped.count, 23);
        }
      } finally {
        await testing.close();
      }
    });
  }
  console.log("Postgres: field masking, deny list, group recomputation and both search grants passed.");
} else {
  console.log("Set CLIENTDB_TEST_PG to also run the Postgres documentation scenarios.");
}
