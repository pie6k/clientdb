import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import GithubSlugger from "github-slugger";
import matter from "gray-matter";
import { SITE_URL } from "../components/site";

/** The docs, in reading order. A slug is the path under `/docs`; `""` is the introduction. */
const NAV: readonly { title: string; slugs: readonly string[] }[] = [
  { title: "Get started", slugs: ["", "try", "how-it-works", "installation", "quick-start", "thinking-in-clientdb"] },
  { title: "Plan your app", slugs: ["guides", "schema/prisma", "schema", "server/auth", "server/permissions", "guides/permission-recipes", "guides/load-modes"] },
  { title: "Build the client", slugs: ["client/queries", "client/reactivity", "client/mutations", "client/transactions", "server/archive-delete", "storage", "client/models", "swift"] },
  { title: "Connect your server", slugs: ["transports/http", "transports/node", "transports/websocket", "server/writes", "schema/prisma-writes", "server/access-changes"] },
  { title: "Test and deploy", slugs: ["guides/testing", "guides/security", "guides/deploy-vercel-neon", "server/postgres", "server/migrations", "versions", "troubleshooting", "guides/force-sync", "reference/faq"] },
  { title: "API reference", slugs: ["public-api-overview", "reference/client", "reference/queries", "reference/schema", "reference/permissions", "reference/prisma", "server/engine", "reference/swift", "reference/errors"] },
  { title: "Inside sync", slugs: ["concepts", "server/conflicts", "server/access-plan", "server/outbox", "reference/protocol", "reference/benchmarks"] },
];

const CONTENT_DIR = path.join(process.cwd(), "content", "docs");

export interface DocMeta {
  slug: string;
  href: string;
  title: string;
  /** The sidebar label when it should be shorter than the title. */
  navTitle: string;
  description: string;
  section: string;
}

export interface Heading {
  depth: 2 | 3;
  text: string;
  id: string;
}

export interface Doc extends DocMeta {
  /** The file under `content/docs`. */
  file: string;
  source: string;
  headings: Heading[];
}

export interface NavSection {
  title: string;
  pages: Pick<DocMeta, "href" | "navTitle">[];
}

export interface SearchEntry {
  /** Page title, or the page and its section heading. */
  title: string;
  section: string;
  href: string;
  text: string;
}

function hrefOf(slug: string) {
  return slug ? `/docs/${slug}` : "/docs";
}

function fileOf(slug: string) {
  const direct = path.join(CONTENT_DIR, `${slug || "index"}.mdx`);
  if (existsSync(direct)) return direct;
  return path.join(CONTENT_DIR, slug, "index.mdx");
}

const cache = new Map<string, Doc>();

/** Inline markdown reduced to the text rehype-slug sees, so heading ids match. */
function plainInline(text: string) {
  return text
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*([^*]*)\*\*/g, "$1")
    .replace(/\*([^*]*)\*/g, "$1")
    .trim();
}

function extractHeadings(source: string): Heading[] {
  const slugger = new GithubSlugger();
  const headings: Heading[] = [];
  let inFence = false;
  for (const line of source.split("\n")) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (inFence) continue;
    const match = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (!match) continue;
    const text = plainInline(match[2]!);
    headings.push({ depth: match[1]!.length as 2 | 3, text, id: slugger.slug(text) });
  }
  return headings;
}

export function getDoc(slug: string): Doc | null {
  const cached = cache.get(slug);
  if (cached) return cached;
  const section = NAV.find((s) => s.slugs.includes(slug));
  if (!section) return null;
  const file = fileOf(slug);
  const { data, content } = matter(readFileSync(file, "utf8"));
  const doc: Doc = {
    slug,
    href: hrefOf(slug),
    title: String(data.title),
    navTitle: String(data.navTitle ?? data.title),
    description: String(data.description ?? ""),
    section: section.title,
    file: path.relative(CONTENT_DIR, file),
    source: content,
    headings: extractHeadings(content),
  };
  cache.set(slug, doc);
  return doc;
}

/** Every page, in reading order. */
export function allSlugs(): string[] {
  return NAV.flatMap((section) => section.slugs);
}

export function getNav(): NavSection[] {
  return NAV.map((section) => ({
    title: section.title,
    pages: section.slugs.map((slug) => {
      const doc = getDoc(slug)!;
      return { href: doc.href, navTitle: doc.navTitle };
    }),
  }));
}

export function getNeighbours(slug: string): { prev: DocMeta | null; next: DocMeta | null } {
  const slugs = allSlugs();
  const index = slugs.indexOf(slug);
  if (index === -1) return { prev: null, next: null };
  const meta = (s: string | undefined) => {
    if (s === undefined) return null;
    const { source: _source, headings: _headings, file: _file, ...rest } = getDoc(s)!;
    return rest;
  };
  return { prev: meta(index > 0 ? slugs[index - 1] : undefined), next: meta(slugs[index + 1]) };
}

/** Keep API names even when their only example lives in a code block or a long options table. */
function plainText(markdown: string) {
  return markdown
    .replace(/^```[^\n]*$/gm, " ")
    .replace(/<DataFlow \/>/g, " ")
    .replace(/^\s*\|?[-:| ]+\|?\s*$/gm, " ")
    .replace(/[|#>*]/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** One entry per page and per `##`/`###` section, for the search dialog. */
export function getSearchIndex(): SearchEntry[] {
  const entries: SearchEntry[] = [];
  for (const slug of allSlugs()) {
    const doc = getDoc(slug)!;
    const parts = doc.source.split(/^(?=#{2,3}\s)/m);
    const slugger = new GithubSlugger();
    const preamble = /^#{2,3}\s/.test(parts[0] ?? "") ? "" : (parts[0] ?? "");
    entries.push({ title: doc.title, section: doc.section, href: doc.href, text: plainText(`${doc.description} ${preamble}`) });
    for (const part of parts) {
      const match = /^(#{2,3})\s+(.+?)\s*$/m.exec(part);
      if (!match || match.index !== 0) continue;
      const heading = plainInline(match[2]!);
      entries.push({
        title: `${doc.title} › ${heading}`,
        section: doc.section,
        href: `${doc.href}#${slugger.slug(heading)}`,
        text: plainText(part.slice(match[0].length)),
      });
    }
  }
  return entries;
}

/** Absolute links in llms.txt; `SITE_URL` overrides the origin, e.g. for preview deploys. */
const SITE_ORIGIN = process.env.SITE_URL ?? SITE_URL;

/** Copy and bot output is plain Markdown, with links that still work outside this site. */
export function pageMarkdown(doc: Doc) {
  const body = doc.source.trim()
    .replace("<DataFlow />", "Your app (local objects) ↔ Your server (access rules) ↔ Postgres (stored rows)")
    .replace(/\]\(\/(?!\/)/g, `](${SITE_ORIGIN}/`)
    .replace(/^```(\w+) title="([^"]+)"$/gm, "`$2`\n\n```$1");
  return `# ${doc.title}\n\n> ${doc.description}\n\n${body}\n`;
}

/** `llms.txt`: what clientdb is, then every docs page with its one-line description. */
export function getLlmsIndex() {
  const sections = NAV.map((section) => {
    const lines = section.slugs.map((slug) => {
      const doc = getDoc(slug)!;
      return `- [${doc.title}](${SITE_ORIGIN}${doc.href}): ${doc.description}`;
    });
    return `## ${section.title}\n\n${lines.join("\n")}`;
  });
  return `# clientdb

> clientdb syncs Postgres rows to local objects through your application server. Server rules decide who can read and change each row. Clients can show edits before confirmation and roll them back on refusal.

Start with [two clients](${SITE_ORIGIN}/docs/try) for a runnable in-memory example. For Postgres, use [the Next.js guide](${SITE_ORIGIN}/docs/quick-start). Check [versions](${SITE_ORIGIN}/docs/versions) before assuming a source-branch change is published.

[All pages as Markdown](${SITE_ORIGIN}/llms-full.txt)

${sections.join("\n\n")}
`;
}

/** `llms-full.txt`: every docs page in reading order, as Markdown. */
export function getLlmsFull() {
  return allSlugs()
    .map((slug) => pageMarkdown(getDoc(slug)!))
    .join("\n---\n\n");
}
