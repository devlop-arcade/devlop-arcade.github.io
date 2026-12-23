import { test, expect, type Locator } from "@playwright/test";
test("All games share a full-window fallback with a reachable exit", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(document, "fullscreenEnabled", { value: false }),
  );
  for (const name of [
    "fruit-wars",
    "whack-a-mole",
    "spark-tap",
    "smack-town",
    "emberdeep",
  ]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/" + name + "/");
    await expect(page.locator("#board > *").first()).toBeVisible();
    if (name === "emberdeep") await page.getByText("Try solo").click();
    const menu = page.locator("#arcade-menu");
    for (const [width, height] of [
      [390, 844],
      [844, 390],
      [320, 568],
      [568, 320],
      [1280, 850],
    ]) {
      await page.setViewportSize({ width, height });
      await expect(menu).toBeInViewport({ ratio: 1 });
      if (name === "spark-tap") {
        const bounds = (await menu.boundingBox())!;
        const field = (await page.locator(".st-field").boundingBox())!;
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(field.y);
      }
      await expect(page.locator("#board")).toHaveCSS("height", height + "px");
      expect(
        await page
          .locator("#board")
          .evaluate((e) => e.scrollWidth - e.clientWidth),
        name,
      ).toBeLessThanOrEqual(1);
      if (name !== "emberdeep")
        expect(
          await page
            .locator("#board")
            .evaluate((e) => e.scrollHeight - e.clientHeight),
          name,
        ).toBeLessThanOrEqual(1);
      else await expect(page.locator(".ed-controls")).toBeInViewport();
    }
    await menu.click();
    await expect(page.locator("#game-friends")).toContainText("Friends");
    await page.getByRole("button", { name: "Return to game" }).click();
    await expect(page.locator("#arcade-panel")).toBeHidden();
    await menu.click();
    await page.getByRole("link", { name: "Back to hub" }).click();
    await expect(page).toHaveURL("/");
  }
});

test("Fullscreen keeps a live round and handles native exit", async ({
  page,
}) => {
  await page.goto("/fruit-wars/");
  await page.locator(".fw-select").selectOption("18");
  await page.locator(".fw-teams").click();
  await page.locator('[data-node="0"]').click();
  await page.locator(".fw-pads .linked").first().click();
  await expect(page.locator(".fw-lines path")).toHaveCount(1);
  if (await page.evaluate(() => document.fullscreenEnabled)) {
    await expect
      .poll(() => page.evaluate(() => document.fullscreenElement?.tagName))
      .toBe("HTML");
    await page.evaluate(() => document.exitFullscreen());
  } else await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveClass(/game-full/);
  await expect(page.locator(".fw-teams")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".fw-lines path")).toHaveCount(1);
});

async function center(el: Locator) {
  const r = (await el.boundingBox())!;
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}
test("Fruit Wars mobile hold, slide, drag, cancel and scroll lock", async ({
  browser,
}) => {
  const page = await browser.newPage({
    baseURL: "http://127.0.0.1:4180",
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    await page.goto("/fruit-wars/");
    await page.locator(".fw-select").selectOption("18");
    const home = page.locator('[data-node="0"]');
    const wheel = page.locator(".fw-wheel");
    const cdp = await page.context().newCDPSession(page);
    const touch = (
      type: "touchStart" | "touchEnd" | "touchCancel" | "touchMove",
      pt?: { x: number; y: number },
    ) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: pt ? [pt] : [],
      });
    await touch("touchStart", await center(home));
    await expect(wheel).toBeVisible();
    await touch(
      "touchMove",
      await center(wheel.locator("button[aria-pressed=false]").first()),
    );
    await touch("touchEnd");
    await expect(wheel).toBeHidden();
    await expect(home).toContainText("↻");
    await home.tap();
    await expect(home).not.toContainText("↻", { timeout: 1200 });
    await touch("touchStart", await center(home));
    await touch("touchCancel");
    await page.waitForTimeout(400);
    await expect(wheel).toBeHidden();
    await touch("touchStart", await center(home));
    await expect(wheel).toBeVisible();
    await touch("touchEnd");
    await wheel.getByLabel("Close fruit picker").tap();
    await expect(wheel).toBeHidden();
    await touch("touchStart", await center(home));
    const start = await center(home);
    const target = page.locator('[data-node="8"]');
    const end = await center(target);
    // A short swipe can end inside the starting post.
    await touch("touchMove", {
      x: start.x + (end.x - start.x) * 0.25,
      y: start.y + (end.y - start.y) * 0.25,
    });
    await expect(target).toHaveClass(/fw-snap/);
    await expect(target).toHaveAttribute("data-matchup", /^(↑↑?|↓↓?|–)$/);
    await expect(page.locator(".fw-fogged[data-matchup]")).toHaveCount(0);
    expect(
      await target.evaluate((el) => getComputedStyle(el, "::before").content),
    ).toBe(JSON.stringify(await target.getAttribute("data-matchup")));
    await touch("touchEnd");
    await expect(page.locator(".fw-lines path")).toHaveCount(1);
    await home.tap();
    await expect(page.locator(".fw-lines path")).toHaveCount(0);
    expect(
      await page.evaluate(() => [scrollY, document.getSelection()?.toString()]),
    ).toEqual([0, ""]);
    await expect(page.locator("html")).toHaveClass(/game-full/);
  } finally {
    await page.close();
  }
});
