/** Against a running production build: yarn node --import tsx web/verify.ts [url] */
import assert from "node:assert/strict";
import { chromium, type Page } from "playwright";
import { examples, snippets } from "./components/marketing/snippets";

const url = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });

async function verifyPalette(page: Page, scheme: "light" | "dark") {
  const dark = scheme === "dark";
  const paper = dark ? "rgb(12, 15, 21)" : "rgb(250, 251, 249)";
  const surface = dark ? "rgb(19, 24, 33)" : "rgb(255, 255, 255)";
  const accent = dark ? "rgb(128, 159, 255)" : "rgb(23, 61, 241)";
  assert.equal(await page.locator("header").evaluate((el) => getComputedStyle(el.parentElement!.parentElement!).backgroundColor), paper);
  const diagrams = page.locator("main svg[viewBox]:has(text)");
  assert.deepEqual(await diagrams.evaluateAll((items) => items.map((el) => getComputedStyle(el).color)), Array(4).fill(accent));
  const frames = page.locator("[data-slot=code-frame]");
  const exampleCount = Object.keys(examples).length;
  assert.deepEqual(await frames.evaluateAll((items) => items.map((el) => getComputedStyle(el).backgroundColor)), Array(exampleCount).fill(surface));
  const code = page.locator("pre.shiki");
  assert.equal(await code.count(), exampleCount + 1);
  assert.ok(await code.evaluateAll((blocks, scheme) => blocks.every((block) => {
    const tokens = block.querySelectorAll("span[style]");
    return tokens.length > 0 && Array.from(tokens).every((token) => {
      const style = getComputedStyle(token);
      const expected = style.getPropertyValue(`--shiki-${scheme}`).trim();
      const rgb = expected.match(/[\da-f]{2}/gi)?.map((hex) => parseInt(hex, 16));
      return rgb && style.color === `rgb(${rgb.join(", ")})`;
    });
  }), scheme));
}

async function verifyThemeControl(page: Page) {
  const theme = page.getByRole("button", { name: "Toggle dark mode" });
  await page.emulateMedia({ colorScheme: "light" });
  await page.getByRole("button", { name: "Toggle dark mode", pressed: false }).waitFor();
  await verifyPalette(page, "light");
  await theme.press("Enter");
  await page.getByRole("button", { name: "Toggle dark mode", pressed: true }).waitFor();
  await verifyPalette(page, "dark");
  await page.reload({ waitUntil: "networkidle" });
  await verifyPalette(page, "dark");
  await page.getByRole("link", { name: "Read the docs" }).click();
  await page.waitForURL(`${url}/docs`);
  assert.equal(await page.locator("html").getAttribute("data-scheme"), "dark");
  await theme.click();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(url, { waitUntil: "networkidle" });
  await verifyPalette(page, "light");
  await theme.click();
  await verifyPalette(page, "dark");
}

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

async function verifyRelations(page: Page) {
  const demo = page.getByRole("region", { name: /Follow relations/ });
  const trace = demo.getByRole("status");
  const docs = demo.getByRole("button", { name: "Comments on Update docs" });
  const release = demo.getByRole("button", { name: "Comments on Publish package" });
  const count = () => trace.locator("strong").textContent();
  assert.equal(await count(), "0 requests after initial sync");
  assert.ok(await demo.getByText("Website · by Maya").isVisible());
  await docs.press("Enter");
  await trace.getByText(/Loading comments/).waitFor();
  await trace.getByText(/Loaded on demand/).waitFor();
  assert.equal(await count(), "1 request after initial sync");
  assert.equal(await trace.getByRole("listitem").count(), 2);
  await docs.click();
  assert.equal(await docs.getAttribute("aria-expanded"), "false");
  await docs.click();
  assert.match(await trace.innerText(), /Read locally/);
  assert.equal(await count(), "1 request after initial sync");
  await release.click();
  await trace.getByText("Tests passed on both platforms.").waitFor();
  assert.equal(await count(), "2 requests after initial sync");
  assert.equal(await trace.getByRole("listitem").count(), 1);
  await docs.click();
  assert.match(await trace.innerText(), /Read locally/);
  assert.equal(await count(), "2 requests after initial sync");
  await demo.getByRole("button", { name: "Reset" }).click();
  assert.equal(await count(), "0 requests after initial sync");
  assert.equal(await trace.getByRole("listitem").count(), 0);
}

async function verifyComparison(page: Page) {
  const comparison = page.getByRole("region", { name: /Stop tracking which pages/ });
  assert.deepEqual(await comparison.getByRole("cell").allTextContents(), ["17", "0", "24", "0", "0", "1", "2,610", "2,596"]);
  const summary = comparison.locator("summary");
  await summary.press("Enter");
  assert.ok(await comparison.getByText(/router.refresh/).isVisible());
  const rows = comparison.getByRole("table", { name: /Breakdown/ }).locator("tbody tr");
  const totals = await rows.evaluateAll((rows) => [1, 2].map((column) => {
    return rows.reduce((sum, row) => sum + Number(row.children[column]?.textContent), 0);
  }));
  assert.deepEqual(totals, [17, 24]);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await summary.click();
  const action = comparison.getByRole("heading", { level: 3 });
  assert.equal(await action.innerText(), "Change a due date");
  await comparison.getByRole("radio", { name: "Comment" }).check();
  assert.equal(await action.innerText(), "Add a comment");
  await page.keyboard.press("ArrowRight");
  assert.equal(await action.innerText(), "Remove a team member");
  assert.ok(await comparison.getByText("beforeCommit").isVisible());
  await page.keyboard.press("ArrowRight");
  assert.equal(await action.innerText(), "Change a due date");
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
  await verifyRelations(page);
  await verifyComparison(page);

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
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(new Error(message.text()));
  });
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    for (const width of [320, 390, 768, 820, 1080, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(url, { waitUntil: "networkidle" });
      assert.equal(await page.locator("html").getAttribute("data-scheme"), colorScheme);
      await verifyPalette(page, colorScheme);
      await verifyApi(page);
      await verifyGuide(page);
      console.log(`${colorScheme} ${width}px: palette, layout, snippets, links, copy, keyboard, relations, tracker comparison, roles, live queries, reconnect and undo passed`);
    }
  }
  await verifyThemeControl(page);

  for (const path of await page.locator('a[href^="/"]').evaluateAll((links) => links.map((link) => link.getAttribute("href")))) {
    assert.ok((await page.request.get(`${url}${path}`)).ok(), `Broken link: ${path}`);
  }
  await page.getByRole("link", { name: "Get started" }).click();
  await page.getByRole("heading", { level: 1, name: /Quick start/ }).waitFor();
  assert.deepEqual(errors, []);

  const staticPage = await browser.newPage({ javaScriptEnabled: false, colorScheme: "dark" });
  await staticPage.goto(url);
  await verifyPalette(staticPage, "dark");
  await verifyComparison(staticPage);
  assert.equal(await staticPage.locator("pre").first().textContent(), snippets[0].code);
  assert.deepEqual(await staticPage.locator("[data-slot=code-frame] pre").allTextContents(), Object.values(examples));
  assert.equal(await staticPage.getByRole("link", { name: "Read the docs" }).getAttribute("href"), "/docs");
  assert.equal(await staticPage.locator("button").first().isVisible(), false);
  console.log("System changes, stored choice, docs toggle, local links, quick start and script-free dark fallback passed");
} finally {
  await browser.close();
}
