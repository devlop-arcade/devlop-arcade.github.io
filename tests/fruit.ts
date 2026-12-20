import { expect, type Page, type Browser } from "@playwright/test";
export async function fruitBrowser(a: Page, b: Page, browser: Browser) {
  const guest = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  try {
    await a.goto("/fruit-wars/");
    await expect(a.locator(".fw-left")).toHaveText("Apple");
    await a.locator(".fw-select").selectOption("8");
    await guest.goto(new URL("/friends/", a.url()).href);
    const row = (p: Page) =>
      p
        .locator(".friend")
        .filter({ hasText: "Apple" })
        .filter({ hasText: "Fruit Wars" });
    await row(guest).getByText("Watch").click();
    await expect(guest.locator(".fw-map")).toHaveText("Twin rivers");
    await expect(guest.locator(".fw button")).toHaveCount(0);
    await row(b).getByText("Join").click();
    await expect(a.locator(".fw-right")).toHaveText("Berry");
    await expect(b.locator(".fw-mode")).toHaveText("Live duel");
    await expect(guest.locator(".fw-right")).toHaveText("Berry");
    await b.locator('[data-node="1"]').click();
    await expect(b.locator(".fw-types button[aria-pressed=true]")).toHaveCount(
      1,
    );
    const next = await b
      .locator(".fw-types button[aria-pressed=false]")
      .first()
      .getAttribute("aria-label");
    await b.getByLabel(next!).click();
    await expect(a.locator('[data-node="1"] b')).toContainText("↻");
    await expect(guest.locator('[data-node="1"] b')).toContainText("↻");
    await a.locator('[data-node="0"]').click();
    await a.locator(".fw-pads .linked").first().click();
    await expect(b.locator(".fw-lines path")).toHaveCount(1);
    await expect(guest.locator(".fw-lines path")).toHaveCount(1);
    await a.goto("/friends/");
    await expect(b.locator(".fw-result")).toContainText("Match ended");
    await b.goto("/friends/");
    console.log(
      "Fruit Wars host, guest orders, spectators, shared routes and exit passed",
    );
  } finally {
    await guest.close();
  }
}
