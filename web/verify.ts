/** Against a running production build: yarn node --import tsx web/verify.ts [url] */
import assert from "node:assert/strict";
import { chromium, type Locator, type Page } from "playwright";
import { files } from "./components/marketing/snippets";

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
  const decks = page.getByRole("navigation", { name: /topics$/ });
  assert.deepEqual(await decks.evaluateAll((items) => items.map((el) => getComputedStyle(el.parentElement!).backgroundColor)), [surface, surface]);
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
  const topic = (area: Locator, name: string) => area.getByRole("navigation").getByRole("link", { name, exact: true });
  const compact = page.viewportSize()!.width <= 800;
  const visited = new Set<keyof typeof files>();
  async function bounds() {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, page.url());
    assert.ok(await page.locator("pre:visible").evaluateAll((blocks) => blocks.every((pre) => pre.scrollWidth <= pre.clientWidth + 1)));
  }
  async function source(name: keyof typeof files, autoOpen = false) {
    const frame = page.locator(`[data-file="${name}"]:visible`);
    const open = button(frame, "Show code");
    if (compact && !autoOpen) await open.click();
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
    if (compact) await button(frame, "Hide code").click();
  }

  await page.getByRole("link", { name: "How it works", exact: true }).click();
  assert.equal(await page.evaluate(() => document.activeElement?.id), "how-it-works");
  assert.equal(await setup.getByRole("button", { name: /^Step / }).count(), 5);
  assert.equal(await sync.getByRole("button", { name: /^Step / }).count(), 4);
  assert.ok(await button(setup, "Back").isDisabled());
  await source("prisma");
  await button(setup, "Show generator").click();
  await source("generator", true);
  const start = setup.getByRole("combobox", { name: "Starting point" });
  for (const [point, file] of [["pull", "generator"], ["native", "native"], ["manual", "mapping"]] as const) {
    await start.selectOption(point);
    await source(file);
  }
  await button(setup, "Add relations").press("Enter");
  await source("relations");
  assert.ok(await active(setup).getByText("Update docs · Publish package").isVisible());
  await button(setup, "Next").press("Enter");
  await page.locator("h3:focus").waitFor();
  await source("helper");
  const fields = active(setup).locator("dd");
  assert.deepEqual(await fields.allTextContents(), ["Sent", "Not sent", "Allowed"]);
  await setup.getByRole("radio", { name: "Admin" }).check();
  assert.deepEqual(await fields.allTextContents(), ["Sent", "Sent", "Allowed"]);
  await page.keyboard.press("ArrowRight");
  assert.deepEqual(await fields.allTextContents(), ["Not sent", "Not sent", "Denied"]);
  await button(setup, "Explore the rules").click();
  await source("compose", true);
  for (const file of ["types", "todoRules", "finalRules"] as const) {
    await setup.getByRole("combobox", { name: "Rule example" }).selectOption(file);
    await source(file);
    if (file === "types") {
      await setup.getByRole("combobox", { name: "Todo field" }).selectOption("title");
      assert.ok(await setup.getByText("todo.title: string").isVisible());
    }
  }
  await button(setup, "Step 3: Route").click();
  const route = setup.getByRole("combobox", { name: "Route example" });
  await source("route");
  await route.selectOption("engine");
  await source("engine");
  await button(setup, "Add realtime").click();
  await source("node");
  await route.selectOption("browser");
  await source("liveDb");
  assert.ok(await setup.getByText(/Pushed over/).isVisible());
  await topic(setup, "Client").click();
  await source("checklist");
  for (const file of ["db", "provider"] as const) {
    await setup.getByRole("combobox", { name: "Client example" }).selectOption(file);
    await source(file);
  }
  await setup.getByRole("checkbox", { name: "Update docs" }).check();
  await setup.getByText("Pending", { exact: true }).waitFor();
  assert.ok(await active(setup).getByText("1 open").isVisible());
  await setup.getByText("Confirmed", { exact: true }).waitFor();
  await button(setup, "Next").click();
  await button(setup, "Use clientdb").click();
  assert.ok(await setup.getByText("Shared sync route", { exact: true }).isVisible());
  await bounds();
  await button(setup, "Show before").click();
  assert.ok(await button(setup, "Next").isDisabled());

  await source("sql");
  await button(sync, "Show the trigger").click();
  await source("trigger", true);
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
  await topic(sync, "Loading").click();
  await source("lazy");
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
  await topic(sync, "Offline").click();
  await button(sync, "Go offline").click();
  const check = sync.getByRole("checkbox", { name: "Update docs", exact: true });
  await check.check();
  assert.deepEqual(await totals(), ["1 open", "2 open"]);
  assert.ok(await sync.getByText(/1 queued/).isVisible());
  await bounds();
  await button(setup, "Back").click();
  assert.ok(await active(setup).getByText("1 open").isVisible());
  await button(setup, "Reset example").click();
  assert.ok(await active(setup).getByText("2 open").isVisible());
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
  await button(sync, "Step 4: Conflicts").press("Enter");
  for (const same of [false, true]) {
    await button(sync, same ? "Same field" : "Different fields").click();
    for (const reversed of [false, true]) {
      if (reversed) await button(sync, "Reverse save order").click();
      const title = same && reversed ? "Update setup docs" : "Update API docs";
      assert.equal(await active(sync).getByRole("checkbox", { name: new RegExp(title), checked: !same }).count(), 2);
      await bounds();
    }
  }
  assert.ok(await button(sync, "Next").isDisabled());
  assert.deepEqual(visited, new Set(Object.keys(files)));
  await page.goto(`${url}/#offline`);
  await page.reload({ waitUntil: "networkidle" });
  await sync.getByRole("button", { name: "Go offline" }).waitFor();
  assert.equal(await topic(setup, "Schema").getAttribute("aria-current"), "step");
  await topic(sync, "SQL").click();
  await page.goto(`${url}/#writes`);
  await button(sync, "Go offline").waitFor();
  await page.goto(`${url}/#views`);
  await setup.getByRole("checkbox", { name: "Update docs" }).waitFor();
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
  const topic = (area: Locator, name: string) => area.getByRole("navigation").getByRole("link", { name, exact: true });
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
  async function advance(area: Locator, name: string) {
    const next = button(area, "Next");
    const before = await visible(next);
    await press(next);
    assert.equal(await topic(area, name).getAttribute("aria-current"), "step");
    assert.ok(Math.abs((await visible(next)).y - before.y) < 16, `Next moved in ${name}`);
    await visible(area.getByRole("navigation"));
  }

  try {
    await page.goto(url, { waitUntil: "networkidle" });
    assert.match(await setup.innerText(), /2 open to 1 open before the server replies/);
    assert.match(await sync.innerText(), /server refuses[\s\S]+checkmark disappears[\s\S]+last one the server commits wins/);
    await enter(topic(setup, "Schema"), 270);
    for (const name of ["Permissions", "Route", "Client"]) await advance(setup, name);
    await press(setup.getByRole("checkbox", { name: "Update docs" }));
    await visible(example(setup).getByText("1 open"));
    await advance(setup, "What goes away");
    await press(button(setup, "Use clientdb"));
    const before = button(setup, "Show before");
    await visible(before);
    if (!mobile) assert.ok(await before.evaluate((el) => el.matches(":hover")));
    await visible(setup.getByText("Shared sync route", { exact: true }));
    const colors = await before.evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((animation) => animation.finished));
      const style = getComputedStyle(el);
      return [style.color, style.backgroundColor];
    });
    const luminance = colors.map((color) => {
      const [red, green, blue] = color.match(/\d+/g)!.map((value) => {
        const channel = Number(value) / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
    });
    const contrast = (Math.max(...luminance) + 0.05) / (Math.min(...luminance) + 0.05);
    assert.ok(contrast >= 4.5, `Show before contrast: ${contrast}`);
    await press(before);
    await visible(button(setup, "Use clientdb"));

    // Simulate scrolling just far enough to reach SQL, without using the tabs.
    await enter(button(sync, "Simulate SQL update"), viewport.height - 120);
    await sync.getByText("Next sync · both updated").waitFor();
    await visible(example(sync));
    await press(button(sync, "Replay without committing"));
    await visible(sync.getByText(/Fresh run/));
    await enter(topic(sync, "SQL"), 320);
    await visible(example(sync));
    await advance(sync, "Loading");
    await press(button(sync, "Open comments on Update docs"));
    await visible(sync.getByText("Requests after startup: 1"));
    await sync.getByText("Done. Ready for review.").waitFor();
    await visible(example(sync));
    await advance(sync, "Offline");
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
    await advance(sync, "Conflicts");
    assert.equal(await button(sync, "Different fields").getAttribute("aria-pressed"), "true");
    await visible(sync.getByText(/Both edits kept/));
    await press(button(sync, "Same field"));
    await visible(sync.getByText(/Sam’s title won/));
    await press(button(sync, "Reverse save order"));
    await visible(sync.getByText(/Maya’s title won/));
    await visible(example(sync));
    for (const name of ["Offline", "Loading", "Conflicts"]) {
      await enter(topic(sync, name), 380);
      await visible(example(sync));
      await visible(button(sync, "Next"));
    }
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
      await verifyComparison(page);
      console.log(`${colorScheme} ${width}px: nine scenes, layout, keyboard, examples and tracker comparison passed`);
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
  assert.equal(await staticPage.locator("[data-active] h3:visible").count(), 9);
  assert.ok(await staticPage.getByText(/rolled-back update/).isVisible());
  assert.equal(await staticPage.getByRole("link", { name: "Read the docs" }).getAttribute("href"), "/docs");
  assert.equal(await staticPage.locator("button").first().isVisible(), false);
  console.log("System changes, stored choice, docs toggle, local links, quick start and script-free dark fallback passed");
} finally {
  await browser.close();
}
