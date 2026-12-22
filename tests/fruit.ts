import { expect, type Page, type Browser } from "@playwright/test";
export async function fruitBrowser(
  a: Page,
  b: Page,
  browser: Browser,
  c: Page,
) {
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
    await expect(row(c)).toContainText("Watch");
    await expect(row(c).getByText("Join")).toHaveCount(0);
    await expect(a.locator(".fw-rules")).toBeDisabled();
    await expect(a.locator('[data-node="1"]')).toHaveAccessibleName(
      /Unexplored/,
    );
    await expect(b.locator('[data-node="0"]')).toHaveAccessibleName(
      /Unexplored/,
    );
    await expect(guest.locator(".fw-fogged")).toHaveCount(0);
    await b.locator('[data-node="1"]').click();
    await expect(b.locator(".fw-types button[aria-pressed=true]")).toHaveCount(
      1,
    );
    const next = await b
      .locator(".fw-types button[aria-pressed=false]")
      .first()
      .getAttribute("aria-label");
    await b.getByLabel(next!).click();
    await expect(b.locator('[data-node="1"] b')).toContainText("↻");
    await expect(guest.locator('[data-node="1"] b')).toContainText("↻");
    await expect(a.locator('[data-node="1"] b')).toHaveText("?");
    await a.locator('[data-node="0"]').click();
    await a.locator(".fw-pads .linked").first().click();
    await expect(guest.locator(".fw-lines path")).toHaveCount(1);
    await expect(guest.locator(".fw-troop use").first()).toHaveAttribute(
      "href",
      /^#fw-unit-[0-6]$/,
    );
    await expect(guest.locator("[data-matchup]")).toHaveCount(0);
    await expect(b.locator(".fw-lines path")).toHaveCount(0);
    await expect(b.locator(".fw-lines circle")).toHaveCount(0);
    await a.goto("/friends/");
    await expect(b.locator(".fw-result")).toContainText("Match ended");
    await b.goto("/friends/");
    // Join a running match without resetting the host or shifting existing seats.
    await a.goto("/fruit-wars/");
    await a.locator(".fw-select").selectOption("3");
    await a.getByRole("button", { name: "Rules", exact: true }).click();
    await a.getByLabel("Fog of war", { exact: true }).uncheck();
    await a.getByLabel("Full elimination", { exact: true }).uncheck();
    await a.getByText("Apply rules").click();
    await expect(a.locator(".fw-fogged")).toHaveCount(0);
    await a.locator('[data-node="0"]').click();
    await a.locator(".fw-pads .linked").first().click();
    await expect(a.locator(".fw-lines path")).toHaveCount(1);
    await row(b).getByText("Join").click();
    await expect(a.locator(".fw-right")).toHaveText("Berry");
    await row(c).getByText("Join").click();
    await expect(c.locator(".fw-roster .mine")).toHaveText("Citrus");
    await expect(c.locator(".fw-lines path")).toHaveCount(1);
    await expect(c.locator(".fw-fogged")).toHaveCount(0);
    await expect(c.locator(".fw-goal")).toContainText("take over its army");
    await b.goto("/friends/");
    await expect(a.locator(".fw-right")).toContainText("bot");
    await c.locator('[data-node="2"]').click();
    await c.locator(".fw-pads .linked").first().click();
    await expect(a.locator(".fw-lines path")).toHaveCount(2);
    await row(b).getByText("Join").click();
    await expect(b.locator(".fw-right")).toHaveText("Berry");
    await expect(b.locator(".fw-lines path")).toHaveCount(2);
    await c.context().close();
    await a.goto("/friends/");
    await b.goto("/friends/");
    console.log(
      "Fruit Wars player fog, open spectator view, alternate rules, duel capacity, seat handoff, three players, guest orders, spectators, shared routes and exit passed",
    );
  } finally {
    await guest.close();
  }
}
