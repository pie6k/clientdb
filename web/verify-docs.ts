/** Run from the repository root: yarn node --import tsx web/verify-docs.ts [production URL] */
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { landingCode } from "./components/marketing/snippets";
import { headingAliases } from "./lib/headingAliases";
import type { SearchEntry } from "./lib/docs";

const origin = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
    reducedMotion: "reduce",
    colorScheme: "light",
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  const getText = async (path: string) => {
    const response = await page.request.get(origin + path);
    assert.ok(response.ok(), path);
    return response.text();
  };
  const search: SearchEntry[] = JSON.parse(await getText("/search.json"));
  const pages = search.filter(({ href }) => !href.includes("#"));
  const index = await getText("/llms.txt");
  const full = await getText("/llms-full.txt");
  const sitemap = await getText("/sitemap.xml");
  const targets = new Set<string>();
  const links = new Set(search.map(({ href }) => href));
  assert.ok(pages.length);
  assert.equal(links.size, search.length, "Duplicate search URLs");
  assert.ok(!full.includes("<DataFlow"));
  await page.goto(origin, { waitUntil: "networkidle" });
  const checked = new Set<string>(landingCode);
  for (const name of ["How it works", "How data stays in sync"]) {
    const area = page.getByRole("region", { name, exact: true });
    const next = area.getByRole("button", { name: /^Next:/ });
    while (await next.isVisible()) await next.click();
    const blocks = await area.locator("pre.shiki").allTextContents();
    assert.ok(blocks.length, `No rendered examples in ${name}`);
    for (const code of blocks) assert.ok(checked.has(code), "Landing example missing from docs:check");
  }
  for (const href of await page.locator('a[href^="/docs"]').evaluateAll((items) => items.map((item) => item.getAttribute("href")!))) {
    links.add(href);
  }
  for (const { href, title } of pages) {
    assert.ok(index.includes(`${href}): `), `Missing from llms.txt: ${href}`);
    assert.ok(full.includes(`# ${title}\n`), `Missing from llms-full.txt: ${title}`);
    assert.ok(sitemap.includes(`${href}</loc>`), `Missing from sitemap: ${href}`);
    const response = await page.goto(origin + href);
    assert.equal(response?.status(), 200, href);
    assert.equal(await page.locator("article h1").innerText(), title);
    assert.equal(await page.locator("#docs-nav [aria-current]").getAttribute("href"), href);
    const ids = await page.locator("main[id], article [id]").evaluateAll((items) => items.map((item) => item.id));
    assert.equal(new Set(ids).size, ids.length, `Duplicate ids: ${href}`);
    targets.add(href);
    for (const id of ids) targets.add(`${href}#${id}`);
    const paths = await page.evaluate(() => Array.from(document.links)
      .filter((item) => item.origin === location.origin && item.pathname.startsWith("/docs"))
      .map((item) => item.pathname + item.hash));
    for (const path of paths) links.add(path);
  }
  for (const [slug, sections] of Object.entries(headingAliases)) {
    for (const [heading, aliases] of Object.entries(sections)) {
      for (const id of [heading, ...aliases]) links.add(`/docs${slug ? `/${slug}` : ""}#${id}`);
    }
  }
  for (const link of links) assert.ok(targets.has(decodeURI(link)), `Broken link: ${link}`);

  // A historical anchor alone is insufficient: search must find the actual example.
  for (const [query, href, evidence] of [
    ["deny lists", "/docs/guides/permission-recipes#deny-lists", "$.not(blocked)"],
    ["members affects", "/docs/server/access-plan#explicit-groups", 'group("approvedProjects"'],
    ["hasMore loadMore", "/docs/client/queries#show-more-results-with-hasmore-and-loadmore", "Show more"],
    ["checkRemoval", "/docs/guides/testing#test-membership-against-postgres", "system.member.create"],
    ["inviteCode", "/docs/guides/permission-recipes#add-a-restricted-invitation-code", ".nullable().restricted()"],
    ["$pendingCount", "/docs/troubleshooting#sample-the-pending-count-around-a-write", 'sample("settled")'],
  ] as const) {
    const entry = search.find((item) => item.href === href);
    assert.ok(entry && entry.text.includes(evidence), `Missing example at ${href}`);
    await page.getByRole("button", { name: "Search docs" }).click();
    await page.getByPlaceholder("Search the docs…").fill(query);
    await page.getByRole("option").filter({ hasText: entry.title }).first().click();
    await page.waitForURL(origin + href);
  }

  const siteStyles = () => page.evaluate(async () => {
    await document.fonts.ready;
    const brand = document.querySelector('header a[aria-label="clientdb home"]')!;
    const frame = document.querySelector('[data-slot="code-frame"]')!;
    const code = getComputedStyle(frame.querySelector("pre")!);
    return {
      paper: getComputedStyle(document.body).backgroundColor,
      ink: getComputedStyle(document.querySelector("h1")!).color,
      face: getComputedStyle(document.querySelector("h1")!).fontFamily,
      accent: getComputedStyle(brand.querySelector("svg")!).color,
      wordmark: getComputedStyle(brand).font,
      position: brand.getBoundingClientRect().toJSON(),
      panel: getComputedStyle(frame).backgroundColor,
      code: [code.fontFamily, code.fontSize, code.lineHeight],
    };
  });
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(origin, { waitUntil: "networkidle" });
      const landing = await siteStyles();
      assert.match(landing.face, /Instrument Sans/);
      await page.goto(`${origin}/docs`, { waitUntil: "networkidle" });
      assert.equal(await page.locator("html").getAttribute("data-scheme"), scheme);
      assert.deepEqual(await siteStyles(), landing, `Landing and docs differ at ${width}px in ${scheme}`);
      const frame = page.locator('[data-slot="code-frame"]').first();
      await frame.getByRole("button", { name: "Copy code" }).click();
      await frame.getByRole("button", { name: "Copied" }).waitFor();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), await frame.locator("pre").textContent());
      if (width === 390) await page.getByRole("button", { name: "Menu" }).click();
      await page.locator('#docs-nav a[href="/docs/try"]').click();
      await page.waitForURL(`${origin}/docs/try`);
      await page.getByRole("button", { name: "Copy Markdown" }).click();
      await page.getByRole("button", { name: "Copied" }).waitFor();
      assert.match(await page.evaluate(() => navigator.clipboard.readText()), /await edit.confirmed/);
      await page.getByRole("button", { name: "Search docs" }).click();
      const input = page.getByPlaceholder("Search the docs…");
      if (width === 390) assert.ok(await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize) >= 16));
      await input.fill("syncIntervalMs");
      await page.getByRole("option").filter({ hasText: "Network and scheduling" }).first().click();
      await page.waitForURL(`${origin}/docs/reference/client#network-and-scheduling`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const row = page.locator("tr").filter({ hasText: "syncIntervalMs" });
      assert.equal(await row.locator("code").first().evaluate((el) => el.getClientRects().length), 1);
      const meaning = row.locator("td").last();
      assert.equal(await meaning.getAttribute("data-column"), "Meaning");
      assert.ok(await meaning.evaluate((cell) => cell.getBoundingClientRect().right <= innerWidth));
    }
  }
  assert.deepEqual(errors, []);
  console.log(`${pages.length} docs, ${search.length} search entries and ${links.size} destinations verified. Navigation, copy, search and both themes passed.`);
} finally {
  await browser.close();
}
