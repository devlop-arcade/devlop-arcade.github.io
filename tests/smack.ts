import { expect, type Page, type Browser } from "@playwright/test";
export async function smackBrowser(a: Page, b: Page, browser: Browser) {
  const game = (p: Page) => p.frameLocator('iframe[title="SmackTown"]');
  const tick = async (p: Page) =>
    game(p)
      .locator("body")
      .evaluate(() => (window as any).__smack?.().session?.lastSnap?.tk ?? 0);
  await a.goto("/smack-town/");
  await a.reload();
  await expect(game(a).locator("#menu-name")).toContainText("Apple", {
    timeout: 10000,
  });
  await game(a).locator("#menu-join").click({ timeout: 5000 });
  const row = b.locator(".friend").filter({ hasText: "Apple" });
  await expect(row.getByText("Join")).toBeVisible();
  await row.getByText("Join").click();
  await expect(game(b).locator("#lobby-roster")).toContainText("Apple");
  await expect(game(a).locator("#lobby-roster")).toContainText("Berry");
  const spectator = await browser.newPage({ baseURL: "http://127.0.0.1:4190" });
  await spectator.goto("/");
  await spectator
    .locator("#live-fights")
    .getByText("Watch")
    .first()
    .click({ timeout: 5000 });
  await expect(game(spectator).locator("#lobby-roster")).toContainText("Berry");
  await game(a).locator("#lobby-add-bot").click();
  await expect(game(b).locator("#lobby-roster")).toContainText("Bot");
  await game(b).locator("#lobby-ready").click();
  await game(a).locator("#lobby-ready").click();
  for (const p of [a, b, spectator])
    await expect.poll(() => tick(p), { timeout: 11000 }).toBeGreaterThan(30);
  await b.reload();
  await expect.poll(() => tick(b), { timeout: 10000 }).toBeGreaterThan(60);
  await a.goto("/friends/");
  await expect(spectator.locator(".st-bar")).toContainText("closed");
  await spectator.close();
  await b.goto("/friends/");
  console.log(
    "SmackTown signed-in fighters, direct reload, Friends join, guest watch and host exit passed",
  );
}
