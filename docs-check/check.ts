/**
 * Type-checks every TypeScript snippet users see against the packages in this repository: the docs pages
 * (`web/content/docs`), the landing page and the READMEs.
 *
 * Each snippet is written into a copy of an example app (`docs-check/apps/<app>`) at the path its title names,
 * so its imports (`@/sync/db`, `../schema`) resolve to the app, and the snippets of one page build on each other.
 * Untitled examples run as standalone modules. No imports or declarations are injected.
 *
 * Run: `yarn docs:check`, or `yarn docs:check quick-start` for the pages whose path contains that text. It generates
 * the apps' Prisma Client and clientdb models first. A full run exercises the checklist flows as well;
 * set CLIENTDB_TEST_PG to a local URL with CREATEDB permission to include the Postgres cases.
 * `yarn docs:check snippets` checks only the landing apps, with the same optional Postgres cases.
 */
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import pg from "pg";
import { files as landingFiles } from "../web/components/marketing/snippets";

const run = promisify(execFile);
const root = fileURLToPath(new URL("..", import.meta.url));
const checkDir = join(root, "docs-check");
const outDir = join(checkDir, ".out");
const prisma = join(root, "node_modules/.bin/prisma");

interface Snippet {
  /** Where it's shown, as `file:line`. */
  source: string;
  page: string;
  app: string;
  lang: "ts" | "tsx";
  /** The path it claims in the app (`src/sync/db.ts`), or undefined for a fragment. */
  path: string | undefined;
  code: string;
}

function* files(directory: string, pattern: RegExp): Generator<string> {
  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) yield* files(path, pattern);
    else if (pattern.test(entry)) yield path;
  }
}

function lineOf(text: string, index: number) {
  return text.slice(0, index).split("\n").length;
}

/** A title names a file of the app when it looks like one (`src/sync/db.ts`, `test/rules.test.ts`). */
function appPath(title: string | undefined, lang: "ts" | "tsx") {
  if (!title) return undefined;
  const path = title.split(" ")[0]!;
  if (!/^[\w@[\].\-/]+\.(ts|tsx)$/.test(path)) return undefined;
  return path.endsWith(`.${lang}`) || lang === "ts" ? path : path.replace(/\.ts$/, ".tsx");
}

export function markdownSnippets(file: string, defaultApp: string): Snippet[] {
  const text = readFileSync(file, "utf8");
  const page = relative(root, file);
  const snippets: Snippet[] = [];
  const fence = /^([ \t]*)```(tsx|ts)\b([^\n]*)\n([\s\S]*?)^\1```/gm;
  for (const match of text.matchAll(fence)) {
    const [, indent, lang, meta, body] = match as unknown as [string, string, "ts" | "tsx", string, string];
    const code = body.replace(new RegExp(`^${indent}`, "gm"), "");
    let title = /title="([^"]+)"/.exec(meta)?.[1];
    // READMEs name the file in a first-line comment instead
    title ??= /^\/\/ ((?:src|test|scripts|server)\/\S+\.tsx?)\s*$/m.exec(code.split("\n")[0] ?? "")?.[1];
    snippets.push({
      source: `${page}:${lineOf(text, match.index)}`,
      page,
      app: /app="([^"]+)"/.exec(meta)?.[1] ?? defaultApp,
      lang,
      path: appPath(title, lang),
      code,
    });
  }
  return snippets;
}

interface Variant {
  name: string;
  app: string;
  /** Snippet files in this variant, by path relative to the variant, with the snippet. */
  files: Map<string, Snippet>;
  /** Files an earlier copy of the page checks, written here too so later snippets can import them. */
  inherited: Map<string, Snippet>;
}

/** Groups a page's snippets into copies of its app: a path a page claims twice starts a new copy. */
function variantsOf(snippets: Snippet[]) {
  const variants: Variant[] = [];
  const byPage = new Map<string, Snippet[]>();
  for (const snippet of snippets) byPage.set(`${snippet.page}|${snippet.app}`, [...(byPage.get(`${snippet.page}|${snippet.app}`) ?? []), snippet]);
  for (const [key, pageSnippets] of byPage) {
    const [page, app] = key.split("|") as [string, string];
    const slug = page.replace(/^web\/content\/docs\//, "").replace(/[^\w]+/g, "-");
    let current: Variant | undefined;
    let fragment = 0;
    for (const snippet of pageSnippets) {
      // registering entity classes changes the whole program, so the snippets before it are checked without it
      const registers = /interface Register\b/.test(snippet.code);
      if (!current || registers || (snippet.path && (current.files.has(snippet.path) || current.inherited.has(snippet.path)))) {
        // the new copy keeps the files the page showed so far, checked in the copy that showed them
        const inherited = new Map<string, Snippet>();
        for (const [path, entry] of [...(current?.inherited ?? []), ...(current?.files ?? [])]) {
          if (!path.startsWith("src/snippets/")) inherited.set(path, entry);
        }
        current = { name: `${slug}-${app}-${variants.length}`, app, files: new Map(), inherited };
        variants.push(current);
      }
      if (snippet.path) current.inherited.delete(snippet.path);
      if (snippet.path) {
        current.files.set(snippet.path, snippet);
      } else {
        fragment += 1;
        current.files.set(`src/snippets/fragment${fragment}.${snippet.lang}`, snippet);
      }
    }
    // a file the page shows further down (`./hooks`) is there for the snippets above it too
    const pageVariants = variants.filter((variant) => variant.name.startsWith(`${slug}-${app}-`));
    for (const [index, variant] of pageVariants.entries()) {
      for (const later of pageVariants.slice(index + 1)) {
        for (const [path, snippet] of later.files) {
          const known = variant.files.has(path) || variant.inherited.has(path);
          if (!path.startsWith("src/snippets/") && !known && !/interface Register\b/.test(snippet.code)) variant.inherited.set(path, snippet);
        }
      }
    }
  }
  return variants;
}

function writeVariant(variant: Variant) {
  const directory = join(outDir, variant.name);
  const app = join(checkDir, "apps", variant.app);
  if (!existsSync(app)) throw new Error(`${[...variant.files.values()][0]?.source}: no example app "${variant.app}" in docs-check/apps`);
  cpSync(app, directory, { recursive: true, filter: (path) => !/(\.prisma|prisma\.config\.ts|[/\\]generated)$/.test(path) });
  if (existsSync(join(app, "src/generated"))) symlinkSync(join(app, "src/generated"), join(directory, "src/generated"), "dir");
  for (const [path, snippet] of variant.inherited) {
    mkdirSync(dirname(join(directory, path)), { recursive: true });
    writeFileSync(join(directory, path), snippet.code);
  }
  for (const [path, snippet] of variant.files) {
    const code = `${snippet.code}\nexport {};\n`;
    mkdirSync(dirname(join(directory, path)), { recursive: true });
    writeFileSync(join(directory, path), code);
  }
  writeConfig(directory);
  return directory;
}

function writeConfig(directory: string) {
  const paths: Record<string, string[]> = { "@/*": ["./src/*"] };
  for (const [name, entry] of Object.entries(PACKAGE_ENTRIES)) paths[name] = [relative(directory, join(root, entry))];
  writeFileSync(
    join(directory, "tsconfig.json"),
    JSON.stringify(
      {
        compilerOptions: {
          target: "ES2023",
          lib: ["ES2023", "DOM", "DOM.Iterable"],
          module: "ESNext",
          moduleResolution: "Bundler",
          strict: true,
          noUncheckedIndexedAccess: true,
          isolatedModules: true,
          verbatimModuleSyntax: true,
          skipLibCheck: true,
          noEmit: true,
          jsx: "react-jsx",
          types: ["node"],
          typeRoots: [relative(directory, join(root, "node_modules/@types"))],
          paths,
        },
        include: ["**/*.ts", "**/*.tsx"],
        exclude: ["src/generated"],
      },
      null,
      2,
    ),
  );
}

/** Every entry point of the packages, from their `exports` (the source files, as inside this repository). */
const PACKAGE_ENTRIES: Record<string, string> = Object.fromEntries(
  readdirSync(join(root, "packages")).flatMap((directory) => {
    const manifest = JSON.parse(readFileSync(join(root, "packages", directory, "package.json"), "utf8")) as { name: string; private?: boolean; exports?: Record<string, unknown> };
    return Object.entries(manifest.exports ?? {})
      .filter((entry): entry is [string, string] => typeof entry[1] === "string")
      .map(([subpath, file]) => [`${manifest.name}${subpath.slice(1)}`, join("packages", directory, file)]);
  }),
);

async function typecheck(directory: string) {
  const tsc = join(root, "node_modules/.bin/tsc");
  try {
    await run(tsc, ["-p", join(directory, "tsconfig.json")], { cwd: directory, maxBuffer: 64 * 1024 * 1024 });
    return "";
  } catch (error) {
    const { stdout, stderr } = error as { stdout?: string; stderr?: string };
    if (!stdout?.includes("error TS")) throw error;
    return `${stdout ?? ""}${stderr ?? ""}`;
  }
}

/** Writes each app's Prisma Client and clientdb models with the generator in this repository. */
async function generateApps() {
  await Promise.all(
    readdirSync(join(checkDir, "apps"))
      .filter((app) => existsSync(join(checkDir, "apps", app, "prisma.config.ts")))
      .map((app) => run(prisma, ["generate", "--config", "prisma.config.ts"], { cwd: join(checkDir, "apps", app) })),
  );
}

export async function isolated(run: (url: string) => Promise<void>) {
  const url = new URL(process.env.CLIENTDB_TEST_PG!);
  const admin = new pg.Client({ connectionString: url.href });
  const name = `docs_${crypto.randomUUID().replaceAll("-", "")}`;
  await admin.connect();
  try {
    // Prisma and node-postgres have different defaults for a URL without a user.
    if (!url.username) url.username = (await admin.query("SELECT current_user")).rows[0].current_user;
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

// No guide app files to fill in missing imports. Each setup compiles as a complete app,
// including both route modules, the split rules, React components and the verification code.
async function checkLanding() {
  const covered = new Set<string>();
  async function build(setup: "prisma" | "pulled" | "native" | "eager", database?: string) {
    const directory = join(outDir, `landing-${setup}`);
    mkdirSync(join(directory, "src/sync"), { recursive: true });
    writeConfig(directory);
    if (setup === "native") {
      // Check the scalar foreign key before the relations step replaces this same file.
      const path = join(directory, landingFiles.native.title);
      writeFileSync(path, landingFiles.native.code);
      const errors = await typecheck(directory);
      if (errors) throw new Error(`Landing initial native schema:\n${errors}`);
      const { schema } = await import(pathToFileURL(path).href);
      assert.ok(schema.meta.todo.fieldNames.includes("projectId"));
      assert.deepEqual(Object.keys(schema.meta.todo.forward), []);
      covered.add("native");
    }
    cpSync(join(checkDir, "apps/landing"), directory, { recursive: true });
    const env = { ...process.env, DATABASE_URL: database, DIRECT_URL: undefined, PORT: "0" };
    const usePrisma = setup !== "native";
    const live = setup === "native" || setup === "eager";
    const alternatives: Partial<Record<keyof typeof landingFiles, boolean>> = {
      generator: usePrisma, prisma: usePrisma, native: false, relations: !usePrisma,
      liveDb: live, db: !live,
    };
    const paths = new Set<string>();
    for (const key of Object.keys(landingFiles) as (keyof typeof landingFiles)[]) {
      if (alternatives[key] === false) continue;
      const file = landingFiles[key];
      if (file.lang === "sql" || file.lang === "bash") continue;
      assert.ok(!paths.has(file.title), `Two landing sources at ${file.title}`);
      paths.add(file.title);
      covered.add(key);
      const path = join(directory, file.title);
      mkdirSync(dirname(path), { recursive: true });
      const eager = setup === "eager" && key === "prisma";
      writeFileSync(path, eager ? file.code.replace('load: "lazy"', 'load: "eager"') : file.code);
    }

    if (usePrisma) {
      cpSync(join(checkDir, "apps/todo/prisma.config.ts"), join(directory, "prisma.config.ts"));
      const options = { cwd: directory, env: { ...env, npm_config_offline: "true" }, stdio: "pipe" as const, timeout: 30_000 };
      if (database) execFileSync(prisma, ["db", "push"], options);
      if (setup === "pulled") {
        // Re-introspect existing tables with the reviewed relation names, then generate from that result.
        const commands = landingFiles.pull.code.split("\n");
        assert.deepEqual(commands, ["npx prisma db pull", "npx prisma generate"]);
        for (const command of commands) execFileSync("npx", command.split(" ").slice(1), options);
        covered.add("pull");
      } else execFileSync(prisma, ["generate"], options);
    }
    const errors = await typecheck(directory);
    if (errors) throw new Error(`Landing ${setup}:\n${errors}`);
    execFileSync(process.execPath, ["--import", "tsx", "verify.ts"], { cwd: directory, env, stdio: "inherit", timeout: 30_000 });
    if (setup === "prisma") {
      covered.add("trigger");
      if (database) covered.add("sql");
    }
  }

  for (const setup of ["prisma", "native", "eager", "pulled"] as const) {
    if (process.env.CLIENTDB_TEST_PG) await isolated((database) => build(setup, database));
    else if (setup !== "pulled") await build(setup);
  }
  for (const key of Object.keys(landingFiles)) {
    if (!process.env.CLIENTDB_TEST_PG && (key === "pull" || key === "sql")) continue;
    assert.ok(covered.has(key), `Unchecked landing file: ${key}`);
  }
  console.log(`Landing: checked ${covered.size} of ${Object.keys(landingFiles).length} snippets.`);
  if (!process.env.CLIENTDB_TEST_PG) console.log("Set CLIENTDB_TEST_PG to include db pull and the landing Postgres cases.");
}

async function main() {
  const filter = process.argv[2];
  await generateApps();
  const docs = [...files(join(root, "web/content/docs"), /\.mdx$/)];
  const readmes = [
    ".", "examples/todos", "bench", "bench/baseline", "spec", "swift",
    ...readdirSync(join(root, "packages")).map((name) => join("packages", name)),
  ].map((directory) => join(root, directory, "README.md")).filter(existsSync);
  const snippets = [...docs, ...readmes]
    .flatMap((file) => markdownSnippets(file, "todo"))
    .filter((snippet) => !filter || snippet.page.includes(filter));

  rmSync(outDir, { recursive: true, force: true });
  if (!filter || "web/components/marketing/snippets.ts".includes(filter)) {
    await checkLanding();
    if (filter && !snippets.length) return;
  }
  // Execute the exact first example in isolation, not a second copy maintained in a test.
  const firstPage = "web/content/docs/try.mdx";
  if (!filter || firstPage.includes(filter)) {
    const example = snippets.find((snippet) => snippet.page === firstPage);
    const expected = /```text\n([\s\S]+?)```/.exec(readFileSync(join(root, firstPage), "utf8"))?.[1];
    assert.ok(example && expected, "The first example needs code and expected output");
    mkdirSync(outDir, { recursive: true });
    const file = join(outDir, "checklist.mts");
    writeFileSync(file, example.code);
    const { stdout } = await run(process.execPath, ["--import", "tsx", file], { cwd: root, timeout: 30_000 });
    assert.equal(stdout.trim(), expected.trim(), "The two-client output changed");
  }

  const variants = variantsOf(snippets);
  const queue = variants.map((variant) => ({ variant, directory: writeVariant(variant) }));
  const failures: string[] = [];
  const workers = Array.from({ length: Math.max(1, Math.min(availableParallelism(), 8)) }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const output = await typecheck(job.directory);
      // Types alone don't catch invalid model selections, incomplete rules or a plan that can't compile.
      const engine = job.variant.files.get("src/sync/engine.ts");
      if (!output && engine?.page === "web/content/docs/quick-start.mdx") {
        await import(pathToFileURL(join(job.directory, "src/sync/engine.ts")).href);
      }
      for (const line of output.split("\n")) {
        const match = /^(.+?)\((\d+),(\d+)\): (error TS\d+: .*)$/.exec(line.trim());
        if (!match) continue;
        const [, file, row, column, message] = match as unknown as [string, string, string, string, string];
        const path = relative(job.directory, join(job.directory, file)).replaceAll("\\", "/");
        const entry = job.variant.files.get(path);
        if (!entry) continue;
        const [source, startLine] = entry.source.split(":") as [string, string];
        const shown = Number(row);
        const at = `${source}:${Number(startLine) + shown}`;
        failures.push(`${at}:${column} ${message}\n    ${entry.code.split("\n")[shown - 1]?.trim() ?? ""}`);
      }
    }
  });
  await Promise.all(workers);
  console.log(`${snippets.length} snippets in ${variants.length} app copies`);
  if (failures.length) {
    console.error(`\n${failures.length} type errors in snippets:\n\n${failures.join("\n")}`);
    process.exit(1);
  }
  console.log("Every snippet type-checks.");
  if (!filter) {
    execFileSync(process.execPath, ["--import", "tsx", join(checkDir, "flows.ts")], {
      cwd: root, stdio: "inherit", timeout: 60_000,
    });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
