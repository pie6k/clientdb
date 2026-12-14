// With the private benchmark checked out at fef9b57ca8c81644b7ac47b2a44d0f10cd770824:
// node docs-check/verify-tracker.mjs /path/to/reference/{conventional,clientdb}/*.patch
// Only aggregate counts go into the site. No checkout modification or app execution.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import checkpoints from "../web/components/marketing/trackerData.json" with { type: "json" };

const patches = process.argv.slice(2).map(path => readFileSync(path, "utf8"));
assert.equal(patches.length, 22, "Expected 11 conventional patches followed by 11 clientdb patches");
assert.equal(
  createHash("sha256").update(patches.join("")).digest("hex"),
  "e2a0b05f2578395e5396e8fbdc27668cba3801824f8189b69fcf4d8303286077",
  "Check snapshot, patch order and LF line endings",
);

function measure(series) {
  const counts = { actions: 0, revalidations: 0, routes: 0, helpers: 0, permissions: 0, ts: 0, sqlAndSchema: 0 };
  const serverModules = new Set();
  return series.map(patch => {
    // These series have no file renames or deletions. Count net changes so that
    // replacements (e.g. priority → severity) don't add another action.
    for (const diff of patch.split(/^diff --git /m).slice(1)) {
      const file = diff.match(/^\+\+\+ b\/(.+)$/m)[1];
      if (/^src\/app\/api\/.*\/route\.ts$/.test(file) && /^new file mode/m.test(diff)) counts.routes++;
      if (/^\+"use server";$/m.test(diff)) serverModules.add(file);
      for (const [, sign, line] of diff.slice(diff.indexOf("@@ ")).matchAll(/^([-+])(.*)$/gm)) {
        const delta = sign === "+" ? 1 : -1;
        if (/^prisma\/(schema\.prisma|migrations\/.*\.sql)$/.test(file)) counts.sqlAndSchema += delta;
        if (!/^src\/.*\.tsx?$/.test(file)) continue;
        counts.ts += delta;
        if (/^src\/lib\/(access|team)\.ts$/.test(file)) counts.helpers += delta;
        if (file.startsWith("src/sync/permissions/")) counts.permissions += delta;
        if (serverModules.has(file) && /^export async function /.test(line)) counts.actions += delta;
        counts.revalidations += delta * (line.match(/\brevalidatePath\(/g)?.length ?? 0);
      }
    }
    return { ...counts };
  });
}

const conventional = measure(patches.slice(0, 11));
const clientdb = measure(patches.slice(11));
assert.equal(checkpoints.length, conventional.length);
checkpoints.forEach(({ feature, actions, revalidations, helpers, permissions, conventionalTS, clientdbTS }, i) => {
  const a = conventional[i];
  const b = clientdb[i];
  assert.deepEqual([a.actions, a.revalidations, a.routes, a.helpers, a.ts],
    [actions, revalidations, 0, helpers, conventionalTS], `Conventional: ${feature}`);
  assert.deepEqual([b.actions, b.revalidations, b.routes, b.permissions, b.ts],
    [0, 0, 1, permissions, clientdbTS], `clientdb: ${feature}`);
});
// The shared base contains 1,482 TypeScript lines and 212 schema/migration lines.
for (const [series, ts, total] of [[conventional, 2610, 3022], [clientdb, 2596, 3033]]) {
  const last = series.at(-1);
  assert.equal(1482 + last.ts, ts);
  assert.equal(ts + 212 + last.sqlAndSchema, total);
}
console.table(checkpoints);
