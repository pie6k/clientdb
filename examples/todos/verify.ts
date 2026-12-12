import assert from "node:assert/strict";
import { chromium, type Page } from "playwright";

/** Both pages run the built guide, including its real HTTP route and IndexedDB persistence. */
export async function verify(aliceUrl: string, bobUrl: string, removeBob: () => Promise<unknown>) {
  const browser = await chromium.launch();
  try {
    const alice = await browser.newPage({ viewport: { width: 320, height: 812 } });
    const bob = await browser.newPage();
    const todo = (page: Page) => page.getByRole("checkbox", { name: /Review the release notes/ });
    const sync = (page: Page) => page.getByRole("button", { name: "Sync now" }).click();
    const api = "**/api/sync/**";
    const firstLoad = alice.waitForResponse("**/api/sync/bootstrap");
    await alice.goto(aliceUrl);
    await todo(alice).waitFor();
    const ready = await alice.evaluate(() => performance.now());
    console.log(`First usable list: ${Math.round(ready)} ms, ${(await (await firstLoad).body()).length} bootstrap bytes`);
    const boxes = await alice.getByRole("checkbox").evaluateAll((inputs) => inputs.map((input) => input.getBoundingClientRect().width));
    assert.deepEqual(boxes, [20, 20], "Wrapping labels must not shrink or misalign the checkboxes");
    await bob.goto(bobUrl);
    await todo(bob).waitFor();
    assert.equal(await todo(bob).isChecked(), false);

    // Keep the app shell available but take the sync service offline, including during reload.
    await alice.route(api, (route) => route.abort("internetdisconnected"));
    const attempted = alice.waitForRequest("**/api/sync/pull");
    await todo(alice).check();
    await attempted;
    await alice.reload();
    await alice.getByText("1 pending").waitFor();
    assert.equal(await todo(alice).isChecked(), true);
    assert.equal(await todo(bob).isChecked(), false);

    await alice.unroute(api);
    await sync(alice);
    await alice.getByText("1 pending").waitFor({ state: "hidden" });
    await sync(bob);
    await todo(bob).and(bob.locator(":checked")).waitFor();

    await removeBob();
    await sync(bob);
    await bob.getByRole("heading", { name: "No shared projects" }).waitFor();
    assert.equal(await bob.getByRole("checkbox").count(), 0);
    await sync(alice);
    await alice.getByText(/Former member/).waitFor();
    assert.equal(await alice.getByRole("checkbox").count(), 2);
    console.log("Quick start passed: edit, reload, reconnect, second viewer, membership removal.");
  } finally {
    await browser.close();
  }
}
