/** Against a running production build: yarn node --import tsx web/verify.ts [url] */
import assert from "node:assert/strict";
import { chromium, type Page } from "playwright";

const url = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });

async function compare(page: Page) {
  await page.goto(`${url}/#compare`, { waitUntil: "networkidle" });
  const form = page.locator("#programme");
  const primary = form.getByRole("button").first();
  const reset = form.locator("[type=reset]");
  const memory = page.getByRole("radio", { name: "Memory only" });
  const disk = page.getByRole("radio", { name: "On disk" });
  const active = () => page.evaluate(() => document.activeElement?.id);
  const position = () => primary.evaluate((button) => button.getBoundingClientRect().top + scrollY);
  const initialY = await position();
  const missing = "Not saved";
  const local = "Saved here";
  const saved = "Saved";

  async function check(action: string, phone: string, laptop: string, otherPhone = phone, otherLaptop = laptop) {
    assert.equal((await primary.innerText()).trim(), action);
    assert.deepEqual(await form.locator("td > span:not([aria-hidden])").allTextContents(), [
      phone, laptop, otherPhone, otherLaptop,
    ]);
    assert.equal(await page.getByText(otherLaptop === saved ? "Phone online" : "Phone offline", { exact: true }).count(), 1);
    assert.equal(await page.getByText("Laptop online", { exact: true }).count(), 1);
    assert.ok(Math.abs(await position() - initialY) < 1, "Primary moved between checkpoints");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.equal(await form.evaluate((element) => element.getAnimations({ subtree: true }).length), 0);
  }

  assert.equal(await active(), "compare");
  assert.equal(await memory.isChecked(), true);
  assert.equal(await reset.isDisabled(), true);
  await check("Save to My day", missing, missing);
  await page.keyboard.press("Tab");
  assert.ok(await primary.evaluate((button) => button.matches(":focus-visible")));
  await page.keyboard.press("Enter");
  await check("Close & reopen offline", local, missing);
  await page.keyboard.press("Space");
  await check("Reconnect phone", missing, missing, local, missing);
  await page.keyboard.press("Enter");
  await check("Try with disk storage", missing, missing, saved, saved);
  await page.keyboard.press("Enter");
  await check("Try with memory only", saved, saved);
  assert.match(await form.getByRole("status").innerText(), /Same steps replayed.*on disk/);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  assert.ok(await primary.evaluate((button) => button.matches(":focus")));
  assert.equal(await disk.isChecked(), true);

  for (const radio of [disk, memory]) {
    await radio.check();
    await primary.click();
    await check("Close & reopen offline", local, missing);
    await form.getByRole("button", { name: "Reconnect instead" }).click();
    await check("Try closing offline", saved, saved);
    assert.ok(await primary.evaluate((button) => button.matches(":focus")));
    await primary.click();
    await check("Close & reopen offline", local, missing);
    await primary.click();
    const onDisk = radio === disk;
    await check("Reconnect phone", onDisk ? local : missing, missing, local, missing);
    await primary.click();
    if (onDisk) await check("Try with memory only", saved, saved);
    else await check("Try with disk storage", missing, missing, saved, saved);
    await reset.click();
    await check("Save to My day", missing, missing);
  }

  await primary.click();
  await memory.press("ArrowRight");
  assert.equal(await disk.isChecked(), true);
  await check("Close & reopen offline", local, missing);
  await primary.click();
  await disk.press("ArrowLeft");
  await check("Reconnect phone", missing, missing, local, missing);
  await memory.press("ArrowRight");
  await check("Reconnect phone", local, missing);
  await page.getByRole("link", { name: "Start with one feature" }).click();
  assert.equal(await active(), "get-started");
  await check("Reconnect phone", local, missing);
  await page.getByRole("link", { name: "Try the save again" }).click();
  assert.equal(await active(), "compare");
  assert.equal(await disk.isChecked(), true);
  await check("Save to My day", missing, missing);
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await memory.isChecked(), true);
}

try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  for (const width of [320, 390, 768, 1080, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await compare(page);
    console.log(`${width}px: both routes, both queues, replay, keyboard, focus, reset and reduced motion passed`);
  }

  for (const link of await page.locator("header nav a, footer a").all()) {
    await link.click();
    assert.equal(await page.evaluate(() => `#${document.activeElement?.id}`), await link.getAttribute("href"));
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const primary = page.locator("#programme > button");
  await primary.evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  assert.match(await primary.innerText(), /Close & reopen/);
  await page.emulateMedia({ media: "print" });
  assert.equal(await primary.isVisible(), false);
  assert.ok(await page.getByText("Reopen offline", { exact: true }).first().isVisible());
  await page.emulateMedia({ media: "screen" });
  await page.getByRole("link", { name: "Open the getting started guide" }).click();
  await page.getByRole("heading", { level: 1, name: /Quick start/ }).waitFor();
  assert.deepEqual(errors, []);
  const staticPage = await browser.newPage({ javaScriptEnabled: false });
  await staticPage.goto(url);
  assert.equal(await staticPage.locator("#programme").isVisible(), false);
  assert.ok(await staticPage.getByText("Both apps show the talk.").isVisible());
  console.log("Anchor focus, repeat activation, print, guide link and script-free fallback passed");
} finally {
  await browser.close();
}
