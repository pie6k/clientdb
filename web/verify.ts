/** Against a running production build: yarn node --import tsx web/verify.ts [url] */
import assert from "node:assert/strict";
import { chromium, type Page } from "playwright";
import { examples, snippets } from "./components/marketing/snippets";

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

async function verifyGuide(page: Page) {
  const frames = page.locator("[data-slot=code-frame]");
  assert.deepEqual(await frames.locator("pre").allTextContents(), Object.values(examples));
  for (const frame of await frames.all()) {
    await frame.getByRole("button", { name: "Copy code" }).click();
    await frame.getByRole("button", { name: "Copied" }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), await frame.locator("pre").textContent());
  }
  assert.ok(await page.locator("pre").evaluateAll((blocks) => blocks.every((pre) => pre.scrollWidth <= pre.clientWidth)));

  const access = page.getByRole("region", { name: /Your server decides/ });
  const fields = access.locator("dd");
  assert.deepEqual(await fields.allTextContents(), ["Sent", "Not sent"]);
  await access.getByRole("radio", { name: "Admin" }).check();
  assert.deepEqual(await fields.allTextContents(), ["Sent", "Sent"]);
  await page.keyboard.press("ArrowRight");
  assert.deepEqual(await fields.allTextContents(), ["Not sent", "Not sent"]);

  const views = page.getByRole("region", { name: /One edit/ });
  const counts = views.getByRole("status");
  const undo = views.getByRole("button", { name: "Undo" });
  const check = views.getByRole("checkbox", { name: "Update docs" });
  const totals = () => counts.locator("strong").allTextContents();
  assert.deepEqual(await totals(), ["2 open", "2 open"]);
  assert.ok(await undo.isDisabled());
  await views.getByRole("button", { name: "Go offline" }).click();
  await check.check();
  assert.deepEqual(await totals(), ["1 open", "2 open"]);
  assert.ok(await views.getByText("This device is offline").isVisible());
  assert.match(await counts.innerText(), /1 queued/);
  await views.getByRole("button", { name: "Reconnect" }).click();
  await counts.getByText("Synced").waitFor();
  assert.deepEqual(await totals(), ["1 open", "1 open"]);
  await undo.press("Enter");
  await counts.getByText("Synced").waitFor();
  assert.deepEqual(await totals(), ["2 open", "2 open"]);
  assert.ok(!await check.isChecked());
  await views.getByRole("button", { name: "Go offline" }).click();
  await check.check();
  await views.getByRole("checkbox", { name: "Publish package" }).check();
  assert.match(await counts.innerText(), /2 queued/);
  assert.deepEqual(await totals(), ["0 open", "2 open"]);
  await views.getByRole("button", { name: "Reconnect" }).click();
  await counts.getByText("Synced").waitFor();
  assert.deepEqual(await totals(), ["0 open", "0 open"]);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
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
    await verifyGuide(page);
    console.log(`${width}px: layout, snippets, links, copy, keyboard, roles, live queries, reconnect and undo passed`);
  }

  for (const path of await page.locator('a[href^="/"]').evaluateAll((links) => links.map((link) => link.getAttribute("href")))) {
    assert.ok((await page.request.get(`${url}${path}`)).ok(), `Broken link: ${path}`);
  }
  await page.getByRole("link", { name: "Get started" }).click();
  await page.getByRole("heading", { level: 1, name: /Quick start/ }).waitFor();
  assert.deepEqual(errors, []);

  const staticPage = await browser.newPage({ javaScriptEnabled: false });
  await staticPage.goto(url);
  assert.equal(await staticPage.locator("pre").first().textContent(), snippets[0].code);
  assert.deepEqual(await staticPage.locator("[data-slot=code-frame] pre").allTextContents(), Object.values(examples));
  assert.equal(await staticPage.getByRole("link", { name: "Read the docs" }).getAttribute("href"), "/docs");
  assert.equal(await staticPage.locator("button").first().isVisible(), false);
  console.log("All local links, quick start and script-free fallback passed");
} finally {
  await browser.close();
}
