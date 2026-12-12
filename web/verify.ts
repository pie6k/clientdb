/** Against a running production build: yarn node --import tsx web/verify.ts [url] */
import assert from "node:assert/strict";
import { chromium, type Page } from "playwright";
import { snippets } from "./components/marketing/snippets";

const url = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });

async function verifyApi(page: Page) {
  const tabs = page.getByRole("tab");
  const panel = page.getByRole("tabpanel");
  assert.equal(await tabs.count(), snippets.length);
  const initial = await tabs.first().boundingBox();
  assert.ok(initial && initial.y < page.viewportSize()!.height);

  for (const [index, snippet] of snippets.entries()) {
    const tab = tabs.nth(index);
    await tab.click();
    assert.equal(await tab.getAttribute("aria-selected"), "true");
    assert.equal(await panel.locator("code").textContent(), snippet.code);
    assert.equal(await panel.getByRole("heading").textContent(), snippet.heading);
    assert.equal(await panel.getByRole("link").getAttribute("href"), snippet.href);
    assert.ok((await page.request.get(`${url}${snippet.href}`)).ok());

    await panel.getByRole("button", { name: "Copy code" }).click();
    await panel.getByRole("button", { name: "Copied" }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), snippet.code);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.equal(await panel.locator("pre").evaluate((pre) => pre.scrollWidth > pre.clientWidth), false);
  }

  await tabs.last().press("ArrowRight");
  await page.getByRole("tab", { name: snippets[0].label, selected: true }).waitFor();
  assert.ok(await tabs.first().evaluate((el) => el.matches(":focus-visible")));
  await page.keyboard.press("ArrowRight");
  await page.getByRole("tab", { name: snippets[1].label, selected: true }).waitFor();
  await page.getByRole("link", { name: "How it works" }).click();
  assert.equal(await page.evaluate(() => document.activeElement?.id), "how-it-works");
  await page.locator("footer").getByRole("link", { name: "clientdb home" }).click();
  assert.equal(await page.evaluate(() => document.activeElement?.id), "top");
}

try {
  const page = await browser.newPage({
    reducedMotion: "reduce",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  for (const width of [320, 390, 768, 820, 1080, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(url, { waitUntil: "networkidle" });
    await verifyApi(page);
    console.log(`${width}px: layout, snippet contents, links, copy, keyboard and anchor focus passed`);
  }

  for (const path of await page.locator('a[href^="/"]').evaluateAll((links) => links.map((link) => link.getAttribute("href")))) {
    assert.ok((await page.request.get(`${url}${path}`)).ok(), `Broken link: ${path}`);
  }
  await page.getByRole("link", { name: "Get started" }).click();
  await page.getByRole("heading", { level: 1, name: /Quick start/ }).waitFor();
  assert.deepEqual(errors, []);

  const staticPage = await browser.newPage({ javaScriptEnabled: false });
  await staticPage.goto(url);
  assert.equal(await staticPage.locator("code").textContent(), snippets[0].code);
  assert.equal(await staticPage.getByRole("link", { name: "Read the docs" }).getAttribute("href"), "/docs");
  assert.equal(await staticPage.locator("button").first().isVisible(), false);
  console.log("All local links, quick start and script-free fallback passed");
} finally {
  await browser.close();
}
