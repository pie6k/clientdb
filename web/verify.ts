/** Against a running production build: yarn node --import tsx web/verify.ts [url] */
import assert from "node:assert/strict";
import { chromium, type Locator, type Page } from "playwright";
import { files } from "./components/marketing/snippets";
import checkpoints from "./components/marketing/trackerData.json" with { type: "json" };

const url = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });

async function verifyPalette(page: Page, scheme: "light" | "dark") {
  const dark = scheme === "dark";
  const paper = dark ? "rgb(12, 15, 21)" : "rgb(250, 251, 249)";
  const surface = dark ? "rgb(19, 24, 33)" : "rgb(255, 255, 255)";
  const accent = dark ? "rgb(128, 159, 255)" : "rgb(23, 61, 241)";
  assert.equal(await page.locator("header").evaluate((el) => getComputedStyle(el.parentElement!.parentElement!).backgroundColor), paper);
  const diagrams = page.locator("main svg[viewBox]:has(text)");
  assert.deepEqual(await diagrams.evaluateAll((items) => items.map((el) => getComputedStyle(el).color)), [accent]);

  const frames = page.locator("[data-slot=code-frame]");
  assert.ok(await frames.evaluateAll((items, color) =>
    items.every((el) => getComputedStyle(el).backgroundColor === color), surface));
  const code = page.locator("pre.shiki");
  // Visited scenes keep their components mounted so an offline edit survives navigation.
  assert.ok(await code.count() >= 2);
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

async function verifyGuide(page: Page, detailed: boolean) {
  const setup = page.getByRole("region", { name: "How it works" });
  const sync = page.getByRole("region", { name: "How data stays in sync" });
  const button = (area: Locator, name: string) => area.getByRole("button", { name, exact: true });
  const active = (area: Locator) => area.locator("[data-active=true]");

  const tab = (area: Locator, name: string) => area.getByRole("tab", { name, exact: true });
  const next = async (area: Locator, name: string, id: string) => {
    await button(area, `Next: ${name}`).press("Enter");
    await area.locator(`#${id}[data-active=true]`).waitFor();
    assert.equal(await area.getByRole("heading", { level: 3 }).count(), 1);
    await bounds();
  };
  const compact = page.viewportSize()!.width <= 800;
  const visited = new Set<keyof typeof files>();
  async function bounds() {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, page.url());
    assert.ok(await page.locator("pre:visible").evaluateAll((blocks) => blocks.every((pre) => pre.scrollWidth <= pre.clientWidth + 1)));
  }

  async function source(name: keyof typeof files) {
    const frame = page.locator(`[data-file="${name}"]:visible`);
    const code = frame.locator("pre");
    await code.waitFor({ state: "visible" });
    assert.equal(await code.textContent(), files[name].code);
    assert.ok(await code.isVisible());
    if (detailed && !visited.has(name)) {
      const fold = frame.getByRole("button", { name: /Show \d+ more/ });
      if (await fold.isVisible()) {
        await fold.press("Enter");
        assert.equal(await frame.locator("[data-fold]:visible").count(), await frame.locator("[data-fold]").count());
        await bounds();
        await button(frame, "Show fewer lines").click();
      }
      await button(frame, "Copy code").click();
      await button(frame, "Copied").waitFor();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), files[name].code);
    }
    visited.add(name);
    await bounds();
  }
  async function examples(area: Locator, options: readonly (readonly [string, keyof typeof files])[]) {
    const collapsed = await button(area, "Show code").isVisible();
    if (collapsed) await button(area, "Show code").click();
    for (const [label, file] of options) {
      await tab(area, label).click();
      await source(file);
    }
    if (collapsed) await button(area, "Hide code").click();
  }

  await page.getByRole("link", { name: "How it works", exact: true }).click();
  assert.equal(await page.evaluate(() => document.activeElement?.id), "how-it-works");

  assert.deepEqual(await setup.getByRole("tab").allTextContents(), ["Prisma schema", "Existing database", "TypeScript"]);
  assert.equal(await button(setup, "Back").count(), 0);
  await source("generator");
  await tab(setup, "Prisma schema").press("ArrowRight");
  await source("pull");
  assert.ok(await button(setup, "Next: Set permissions").isVisible());
  await tab(setup, "Existing database").press("End");
  await source("native");
  await next(setup, "Add relations", "relations");
  await source("relations");
  assert.ok(await active(setup).locator("[data-relation]").isVisible());
  await next(setup, "Set permissions", "permissions");
  await button(setup, "Back").click();
  assert.equal(await active(setup).getAttribute("id"), "relations");
  await button(setup, "Back").click();
  await tab(setup, "TypeScript").press("Home");
  await next(setup, "Set permissions", "permissions");
  assert.ok(await setup.getByLabel("Step 2 of 5").isVisible());
  const list = setup.getByRole("list", { name: "Projects" });
  assert.deepEqual(await list.getByRole("listitem").allTextContents(), ["WebsitePublic", "Mobile appPublic"]);
  await setup.getByRole("radio", { name: "User" }).press("ArrowRight");
  assert.equal(await list.getByRole("listitem").last().textContent(), "BillingPrivate");
  await setup.getByRole("radio", { name: "User" }).check();
  assert.equal(await list.getByRole("listitem").count(), 2);
  await examples(setup, [["Read", "read"], ["Write", "write"], ["All rules", "permissions"]]);
  await next(setup, "Add a sync route", "route");
  await examples(setup, [["Next.js", "route"], ["Engine", "engine"], ["Schema", "prisma"], ["Realtime", "node"]]);
  const http = active(setup).locator("[data-experiment=route]");
  assert.match(await http.innerText(), /GET .+bootstrap[\s\S]*OR FALSE[\s\S]*Website, Mobile app/);
  await http.getByRole("radio", { name: "Admin" }).check();
  assert.match(await http.innerText(), /OR TRUE[\s\S]*Website, Mobile app, Billing/);
  await tab(http, "Write").click();
  assert.match(await http.innerText(), /POST .+pull[\s\S]*name: "Website v2"[\s\S]*UPDATE "Project"[\s\S]*Accepted/);
  await http.getByRole("radio", { name: "User" }).check();
  await button(http, "Replay trace").click();
  assert.match(await http.innerText(), /No UPDATE runs[\s\S]*Rejected[\s\S]*restores Website/);
  await next(setup, "Use the client", "client");
  await examples(setup, [["Client", "db"], ["Read", "projects"], ["Edit", "update"], ["Realtime", "liveDb"]]);
  await button(setup, "Rename Website").press("Enter");
  await setup.getByText("Pending", { exact: true }).waitFor();
  assert.match(await list.innerText(), /Website v2/);
  await setup.getByText("Confirmed", { exact: true }).waitFor();
  await next(setup, "Compare the code", "comparison");
  await verifyComparison(setup);
  await bounds();
  await examples(sync, [["Update", "sql"], ["Trigger", "trigger"]]);
  const totals = () => active(sync).locator("strong").filter({ hasText: /\d open/ }).allTextContents();
  await button(sync, "Simulate SQL update").click();
  await sync.getByText("Waiting for next sync…").waitFor();
  assert.deepEqual(await totals(), ["2 open", "2 open"]);
  await sync.getByText("Maya synced · Sam still waiting").waitFor();
  assert.deepEqual(await totals(), ["1 open", "2 open"]);
  await sync.getByText("Next sync · both updated").waitFor();
  assert.deepEqual(await totals(), ["1 open", "1 open"]);
  await button(sync, "Simulate SQL update").click();
  await button(sync, "Replay without committing").click();
  await sync.getByText(/Rolled back/).waitFor();
  assert.deepEqual(await totals(), ["2 open", "2 open"]);

  await next(sync, "Load on demand", "loading");
  if (compact) await button(sync, "Show code").click();
  await source("lazy");
  if (compact) await button(sync, "Hide code").click();
  const thread = button(sync, "Open comments on Update docs");
  const trace = active(sync).getByRole("status");
  await thread.press("Enter");
  await trace.getByText("Loading…").waitFor();
  await trace.getByText(/Loaded on demand/).waitFor();
  assert.equal(await trace.getByRole("listitem").count(), 2);
  await button(sync, "Close comments on Update docs").click();
  await thread.click();
  assert.match(await trace.innerText(), /Requests after startup: 1[\s\S]*Read locally/);
  await button(sync, "Open comments on Publish package").click();
  await trace.getByText("Tests passed on both platforms.").waitFor();
  assert.match(await trace.innerText(), /Requests after startup: 2/);
  await button(sync, "Reset example").click();
  await thread.click();
  await trace.getByText("Loading…").waitFor();
  await sync.getByRole("radio", { name: "Up front" }).check();
  await thread.click();
  assert.match(await trace.innerText(), /Requests after startup: 0[\s\S]*Read locally/);
  await bounds();

  await next(sync, "Edit offline", "offline");
  await button(sync, "Go offline").click();
  const check = sync.getByRole("checkbox", { name: "Update docs", exact: true });
  await check.check();
  assert.deepEqual(await totals(), ["1 open", "2 open"]);
  assert.ok(await sync.getByText(/1 queued/).isVisible());
  await bounds();
  await button(setup, "Back").click();

  assert.match(await list.innerText(), /Website v2/);
  await button(setup, "Restore original name").click();
  assert.doesNotMatch(await list.innerText(), /Website v2/);
  assert.deepEqual(await totals(), ["1 open", "2 open"]);
  const confirmed = active(sync).getByRole("status").filter({ hasText: /Confirmed\s*·\s*0 queued/ });
  await button(sync, "Reconnect").click();
  await confirmed.waitFor();
  assert.deepEqual(await totals(), ["1 open", "1 open"]);
  await button(sync, "Undo").press("Enter");
  await confirmed.waitFor();
  assert.deepEqual(await totals(), ["2 open", "2 open"]);
  await button(sync, "Go offline").click();
  await check.check();
  await button(sync, "What if the server says no?").click();
  await sync.getByText(/checkbox was restored/).waitFor();
  assert.deepEqual(await totals(), ["2 open", "2 open"]);
  await button(sync, "Go offline").click();
  await check.check();
  await sync.getByRole("checkbox", { name: "Publish package", exact: true }).check();
  assert.deepEqual(await totals(), ["0 open", "2 open"]);
  await button(sync, "Reconnect").click();
  await confirmed.waitFor();
  assert.deepEqual(await totals(), ["0 open", "0 open"]);
  await button(sync, "What if the server says no?").click();
  await sync.getByText(/checkbox was restored/).waitFor();
  assert.deepEqual(await totals(), ["0 open", "0 open"], "A refusal must preserve confirmed edits");

  await next(sync, "Resolve conflicts", "conflicts");
  for (const same of [false, true]) {
    await button(sync, same ? "Same field" : "Different fields").click();
    for (const reversed of [false, true]) {
      if (reversed) await button(sync, "Reverse save order").click();
      const title = same && reversed ? "Update setup docs" : "Update API docs";
      assert.equal(await active(sync).getByRole("checkbox", { name: new RegExp(title), checked: !same }).count(), 2);
      await bounds();
    }
  }
  assert.deepEqual(visited, new Set(Object.keys(files)));

  assert.equal(await sync.getByRole("link", { name: "Get started" }).getAttribute("href"), "/docs/quick-start");
  await page.goto(`${url}/#offline`);
  await page.reload({ waitUntil: "networkidle" });
  await sync.getByRole("button", { name: "Go offline" }).waitFor();

  assert.equal(await active(setup).getAttribute("id"), "schema");
  await page.goto(`${url}/#server`);
  await button(sync, "Simulate SQL update").waitFor();
  await page.goto(`${url}/#writes`);
  await button(sync, "Go offline").waitFor();
  await page.goto(`${url}/#views`);
  await button(setup, "Rename Website").waitFor();
  await page.goto(`${url}/#workflow`);
  await setup.getByRole("slider").waitFor();
  await page.locator("footer").getByRole("link", { name: "clientdb home" }).click();
  assert.equal(await page.evaluate(() => document.activeElement?.id), "top");
}

// Locator.click() scrolls the target into view, so it can't catch a reader
// losing the controls or the second checklist. Only scroll to enter a section.
async function verifyViewport(mobile: boolean, colorScheme: "light" | "dark") {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1366, height: 768 };
  const page = await browser.newPage({ viewport, colorScheme, hasTouch: mobile, isMobile: mobile });
  const setup = page.getByRole("region", { name: "How it works" });
  const sync = page.getByRole("region", { name: "How data stays in sync" });
  const button = (area: Locator, name: string) => area.getByRole("button", { name, exact: true });
  const example = (area: Locator) => area.locator("[data-active=true] [data-experiment]");
  async function visible(target: Locator) {
    const box = await target.boundingBox();
    assert.ok(box && box.y >= 0 && box.y + box.height <= viewport.height && box.x >= 0 && box.x + box.width <= viewport.width,
      `${viewport.width}px ${page.url()} ${target}: ${JSON.stringify(box)}`);
    return box;
  }
  async function press(target: Locator) {
    const { x, y, width, height } = await visible(target);
    if (mobile) await page.touchscreen.tap(x + width / 2, y + height / 2);
    else await page.mouse.click(x + width / 2, y + height / 2);
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  }
  async function enter(target: Locator, position: number) {
    await target.evaluate((el, position) => window.scrollBy(0, el.getBoundingClientRect().top - position), position);
    await press(target);
  }
  async function advance(area: Locator, id: string) {
    const next = area.getByRole("button", { name: /^Next:/ });
    const before = await visible(next);
    await press(next);
    assert.equal(await area.locator("[data-active=true]").getAttribute("id"), id);
    await visible(area.getByRole("heading", { level: 3 }));
    const after = await visible(await next.isVisible() ? next : area.getByRole("link"));
    assert.ok(Math.abs(after.y - before.y) < 16, `Navigation moved in ${id}: ${before.y} to ${after.y}`);
  }
  try {
    await page.goto(url, { waitUntil: "networkidle" });
    await enter(button(setup, "Next: Set permissions"), viewport.height - 80);
    await press(setup.getByRole("radio", { name: "Admin" }));
    await visible(setup.getByText("Private"));
    await advance(setup, "route");
    const http = example(setup);
    await press(http.getByRole("tab", { name: "Write" }));
    await visible(http.getByText("Rejected"));
    await press(http.getByRole("radio", { name: "Admin" }));
    await visible(http.getByText("Accepted"));
    await advance(setup, "client");
    await press(button(setup, "Rename Website"));
    await visible(example(setup).getByText("Website v2"));
    await advance(setup, "comparison");
    await press(setup.getByRole("slider"));
    await visible(setup.getByRole("table"));
    await visible(setup.getByRole("link", { name: "How data stays in sync" }));

    // Simulate scrolling just far enough to reach SQL, without using the tabs.
    await enter(button(sync, "Simulate SQL update"), viewport.height - 120);
    await sync.getByText("Next sync · both updated").waitFor();
    await visible(example(sync));
    await press(button(sync, "Replay without committing"));
    await visible(sync.getByText(/Fresh run/));

    await enter(button(sync, "Next: Load on demand"), viewport.height - 80);
    await press(button(sync, "Open comments on Update docs"));
    await visible(sync.getByText("Requests after startup: 1"));
    await sync.getByText("Done. Ready for review.").waitFor();
    await visible(example(sync));

    await advance(sync, "offline");
    await press(button(sync, "Go offline"));
    await press(sync.getByRole("checkbox", { name: "Update docs", exact: true }));
    const sam = sync.getByRole("group", { name: "Sam", exact: true });
    await visible(sam.getByText("2 open"));
    await press(button(sync, "Reconnect"));
    await sam.getByText("1 open").waitFor();
    await visible(example(sync));
    await press(button(sync, "What if the server says no?"));
    await sync.getByText(/checkbox was restored/).waitFor();
    await visible(sam.getByText("1 open"));
    assert.ok(await sync.getByRole("checkbox", { name: "Update docs", exact: true }).isChecked());
    await visible(example(sync));

    await advance(sync, "conflicts");
    assert.equal(await button(sync, "Different fields").getAttribute("aria-pressed"), "true");
    await visible(sync.getByText(/Both edits kept/));
    await press(button(sync, "Same field"));
    await visible(sync.getByText(/Sam’s title won/));
    await press(button(sync, "Reverse save order"));
    await visible(sync.getByText(/Maya’s title won/));
    await visible(example(sync));
    console.log(`${colorScheme} ${viewport.width}×${viewport.height}: scroll, ${mobile ? "tap" : "click"}, navigation and visible results passed`);
  } finally {
    await page.close();
  }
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


async function verifyComparison(area: Locator) {
  const slider = area.getByRole("slider", { name: "Issue tracker features" });
  assert.equal(await slider.inputValue(), "11");
  await slider.press("Home");
  for (const [i, row] of checkpoints.entries()) {
    if (i > 0) await slider.press("ArrowRight");
    assert.equal(await slider.getAttribute("aria-valuetext"), `${i + 1} feature${i ? "s" : ""}, latest: ${row.feature}`);
    const counts = (await area.getByRole("cell").allTextContents()).map((text) => Number.parseInt(text.replace(",", "")));
    assert.deepEqual(counts, [row.actions, 1, row.revalidations, 0, row.helpers, row.permissions, row.conventionalTS, row.clientdbTS]);
  }
  const summary = area.locator("summary");
  await summary.press("Enter");
  assert.ok(await area.getByText(/2,610 vs. 2,596/).isVisible());
  await summary.click();
}

try {
  await Promise.all([true, false].flatMap((mobile) => (["light", "dark"] as const).map((scheme) => verifyViewport(mobile, scheme))));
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
      await verifyGuide(page, width === 390 || width === 1440);
      console.log(`${colorScheme} ${width}px: both walkthroughs, layout, keyboard, examples and tracker comparison passed`);
    }
  }
  await verifyThemeControl(page);

  for (const path of await page.locator('a[href^="/"]').evaluateAll((links) => links.map((link) => link.getAttribute("href")))) {
    assert.ok((await page.request.get(`${url}${path}`)).ok(), `Broken link: ${path}`);
  }
  await page.getByRole("link", { name: "Get started" }).first().click();
  await page.getByRole("heading", { level: 1, name: /Quick start/ }).waitFor();
  assert.deepEqual(errors, []);

  const staticPage = await browser.newPage({ javaScriptEnabled: false, colorScheme: "dark" });
  await staticPage.goto(url);
  await verifyPalette(staticPage, "dark");
  assert.equal(await staticPage.locator("[data-active] h3:visible").count(), 10);
  assert.ok(await staticPage.getByText(/rolled-back update/).isVisible());
  assert.equal(await staticPage.getByRole("link", { name: "Read the docs" }).getAttribute("href"), "/docs");
  assert.equal(await staticPage.locator("button").first().isVisible(), false);
  console.log("System changes, stored choice, docs toggle, local links, quick start and script-free dark fallback passed");
} finally {
  await browser.close();
}
