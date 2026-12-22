import { test, expect } from "@playwright/test";
import { existsSync } from "node:fs";
test("Pages entries, direct refresh, full round and cached offline play", async ({
  page,
  context,
}) => {
  for (const route of ["games", "friends", "callback", "whack-a-mole"])
    expect(existsSync("dist/" + route + "/index.html")).toBeTruthy();
  await page.goto("/whack-a-mole/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.getByText("Start game").click();
  await page.locator(".up").click();
  await expect(page.locator(".stats b").first()).toHaveText("1");
  await page.getByText("Pause", { exact: true }).click();
  await page.getByText("Resume").click();
  await expect(page.getByText("Play again")).toBeVisible({ timeout: 33000 });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("status")).toContainText("Offline");
  await page.getByText("Start game").click();
  await expect(page.locator(".up")).toBeVisible();
  const paths = await page.evaluate(async () =>
    Promise.all(
      (await caches.keys()).flatMap(async (k) =>
        (await (await caches.open(k)).keys()).map(
          (r) => new URL(r.url).pathname,
        ),
      ),
    ),
  );
  expect(paths.flat()).toContain("/whack-a-mole/");
  expect(paths.flat()).not.toContain("/callback/");
});
test("phone navigation, guest settings and no automatic permission", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript(() => {
    Notification.requestPermission = async () => {
      localStorage.setItem("permission-requested", "yes");
      return "denied" as const;
    };
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Fruit Wars" })).toBeVisible();
  await page.getByLabel("Menu").click();
  await page.getByText("Friends", { exact: true }).click();
  await page.getByLabel("Settings").click();
  await expect(page.getByRole("switch")).toBeDisabled();
  expect(
    await page.evaluate(() => localStorage.getItem("permission-requested")),
  ).toBeNull();
  await page.getByLabel("Close").click();
  await page.getByLabel("Menu").click();
  await page.getByText("Home", { exact: true }).click();
  await page.getByText("Play now").click();
  await expect(page).toHaveURL(/\/fruit-wars\/$/);
});

test("Spark Tap direct refresh, touch precision, miss, pause and offline replay", async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:4180",
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto("/spark-tap/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.locator('.picker [aria-pressed="true"]')).toHaveText(
    "Spark Tap",
  );
  await page.getByText("Start round").tap();
  const orb = page.locator(".st-orb");
  const hit = async () => {
    await expect(orb).toBeVisible();
    const pos = (await orb.boundingBox())!;
    await page.touchscreen.tap(pos.x + pos.width / 2, pos.y + pos.height / 2);
  };
  await hit();
  await expect(page.locator(".st-stats b").nth(2)).toHaveText("100%");
  await expect(orb).toBeVisible();
  await page.getByText("Pause", { exact: true }).tap();
  await expect(orb).toBeHidden();
  await page.getByText("Resume").tap();
  await page.locator(".st-field").tap({ position: { x: 4, y: 6 } });
  await expect(page.locator(".st-stats b").nth(2)).toHaveText("50%");
  for (let i = 1; i < 24; i++) await hit();
  await expect(page.getByText("Play again")).toBeVisible();
  await expect(page.locator(".st-modal p")).toContainText("24 centers");
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("status")).toContainText("Spark Tap");
  await expect(page.locator(".st-footer span")).not.toHaveText("Best 0");
  await page.getByText("Start round").tap();
  await hit();
  await context.close();
});

test("Emberdeep phone hero creation, practice round, crawl and return", async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:4180",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto("/games/");
  await page.locator('a[href="/emberdeep/"]').click();
  await expect(page.locator(".ed")).toBeVisible();
  await page.getByText("Wolf hood").tap();
  await expect(
    page.getByRole("button", { name: "Style Wolf hood" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByText("Try solo").tap();
  await expect(page.locator(".ed-location")).toContainText("Hearthwick");
  await expect(page.locator(".labels")).toContainText("Renown");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.getByText(/Moss Vault · Easy/).tap();
  await page.getByText("Enter dungeon").tap();
  await expect(page.locator(".ed-location")).toContainText("Moss Vault");
  await page.locator(".ed-trial button").filter({ hasText: "Root" }).tap();
  await expect(page.locator(".ed-trial .lit")).toContainText("Root", {
    timeout: 9000,
  });
  await page.reload();
  await expect(page.locator(".ed-location")).toContainText("Moss Vault");
  await expect(page.locator(".ed-trial .lit")).toContainText("Root");
  await page.getByText(/Find the exit/).tap();
  await expect(page.locator(".ed-location")).toContainText("Hearthwick", {
    timeout: 9000,
  });
  await context.close();
});

test("SmackTown mobile practice uses only the arcade session and stays out of offline precache", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/smack-town/");
  await page.reload();
  const frame = page.frameLocator('iframe[title="SmackTown"]');
  await expect(frame.locator("#menu-name")).toHaveText("Guest");
  await expect(frame.locator("#menu-code")).toBeHidden();
  await expect(page.locator(".labels")).toContainText("Lifetime kills");
  expect(await page.locator("iframe").getAttribute("sandbox")).toBe(
    "allow-scripts",
  );
  await expect(
    page.getByRole("button", { name: "Expand", exact: true }),
  ).toBeHidden();
  await expect(page.locator("iframe")).toHaveCSS("height", "840px");
  await frame.locator("#menu-solo").click();
  await frame.locator("#help-close").click();
  await expect
    .poll(() =>
      frame
        .locator("body")
        .evaluate(() => (window as any).__smack().session.game.tick),
    )
    .toBeGreaterThan(5);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  expect(
    await page.evaluate(async () =>
      (
        await Promise.all(
          (await caches.keys()).map(async (k) =>
            (await (await caches.open(k)).keys()).map((r) => r.url),
          ),
        )
      )
        .flat()
        .some((u) => u.includes("/smack-town/arena/")),
    ),
  ).toBeFalsy();
});

test("Emberdeep touch movement, loot and fishing at the ferry", async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:4180",
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.goto("/emberdeep/");
  await page.getByText("Try solo").tap();
  await page.locator('[data-do="interact"]').tap();
  await expect(page.locator(".ed-note")).toContainText("Smashed barrel");
  await page.locator('[data-do="pack"]').tap();
  await page.locator('[data-do^="salvage-"]').first().tap();
  await expect(page.locator(".ed-note")).toContainText("scrap");
  await page.locator('[data-do="journal"]').tap();
  await page.getByText(/^Fish\s*›/).tap();
  await page.locator('[data-do="trade-cast"]').tap();
  await expect(page.locator(".ed-skill")).toContainText("Reel now!", {
    timeout: 6500,
  });
  await page.locator('[data-do="trade-reel"]').tap();
  await expect(page.locator(".ed-note")).toContainText(/Hooked|got away/);
  await context.close();
});

test("Emberdeep interior travel, personal clue, return and reload by touch", async ({
  browser,
}) => {
  const page = await browser.newPage({
    baseURL: "http://127.0.0.1:4180",
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/emberdeep/");
  await page.getByText("Try solo").tap();
  await page.getByRole("button", { name: /Visit Copper Kettle/ }).tap();
  await expect(page.locator(".ed-location")).toContainText("Copper Kettle");
  await page.getByRole("button", { name: /Find Pepper/ }).tap();
  await expect(page.locator(".ed-tale")).toContainText("Pepper’s tag");
  await page.reload();
  await expect(page.locator(".ed-location")).toContainText("Copper Kettle");
  await expect(page.locator(".ed-tale")).toContainText("Pepper’s tag");
  await page.getByRole("button", { name: /Step outside/ }).tap();
  await page.getByRole("button", { name: /Visit Tide Archive/ }).tap();
  await page.getByRole("button", { name: /Examine the painted tide/ }).tap();
  await expect(page.locator(".ed-note")).toContainText("Hush Foundry opens");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  expect(errors).toEqual([]);
  await page.close();
});

test("Fruit Wars touch routes, map selection and direct refresh", async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    baseURL: "http://127.0.0.1:4180",
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
  });
  try {
    const page = await ctx.newPage();
    await page.goto("/fruit-wars/");
    await page.reload();
    await page.getByLabel("Battlefield").selectOption("9");
    await expect(page.locator(".fw-pads [data-node]")).toHaveCount(20);
    await page.locator('[data-node="0"]').tap();
    await page.locator(".fw-pads .linked").first().tap();
    await expect(page.locator(".fw-lines path")).toHaveCount(1);
    await expect(page.locator(".fw-troop use").first()).toHaveAttribute(
      "href",
      /^#fw-unit-[0-6]$/,
    );
    await page.locator('[data-node="0"]').tap();
    await expect(page.locator(".fw-lines path")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    await ctx.close();
  }
});

test("desktop leaderboard tabs stay within their column", async ({ page }) => {
  for (const route of ["fruit-wars", "spark-tap"]) {
    await page.goto("/" + route + "/");
    await expect(page.locator("#board").first()).toBeVisible();
    const width = await page.locator("#board").evaluate((el) => el.clientWidth);
    expect(width).toBeGreaterThan(500);
    await page.locator("#arcade-menu").click();
    await expect(page.locator("#rankings")).toBeVisible();
    expect(
      await page
        .locator("#arcade-panel")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(1280);
  }
});
