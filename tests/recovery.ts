import { expect, type Page } from "@playwright/test";

export async function interruptWorld(page: Page) {
  await page.goto("/emberdeep/");
  const where = page.locator(".ed-location");
  const note = page.locator(".ed-note");
  const account = page.locator("#account");
  await expect(where).toContainText("Hearthwick");
  await expect(account).toContainText("Apple");
  const canvas = await page.locator(".ed canvas").elementHandle();

  // Interrupt the next command *before* a reply. The browser sees either a
  // dropped socket or an open socket that has silently stopped delivering.
  async function interrupt(close: boolean) {
    await page.evaluate((close) => {
      const send = WebSocket.prototype.send;
      WebSocket.prototype.send = function (data) {
        if (!this.url.includes("/v1/database/")) return send.call(this, data);
        WebSocket.prototype.send = send;
        this.send = () => {};
        if (close) this.close();
        else {
          // Let the server commit dungeon entry, but lose the response.
          this.onmessage = null;
          send.call(this, data);
        }
      };
    }, close);
    if (close) await page.keyboard.press("j");
    else await page.getByText("Enter dungeon").click();
    await expect
      .poll(() => note.textContent(), {
        timeout: 14000,
        intervals: [100, 200],
      })
      .toContain("Reconnecting");
    await expect(account).toContainText("Apple", { timeout: 5000 });
    await expect(note).not.toContainText(/Reconnecting|Connection interrupted/);
    expect(await canvas!.evaluate((node) => node.isConnected)).toBe(true);
  }

  await interrupt(true);
  await page.getByText(/Moss Vault · Easy/).click();
  await expect(page.getByText("Enter dungeon")).toBeVisible({ timeout: 8000 });
  // Allow the server movement limiter to clear before sending the use command.
  await page.waitForTimeout(150);
  await interrupt(false);
  await expect(where).toContainText("Moss Vault");
  await page.context().setOffline(true);
  await expect(page.getByRole("status")).toContainText("Offline");
  await expect(account).not.toContainText("Apple");
  await page.context().setOffline(false);
  await expect(account).toContainText("Apple", { timeout: 4000 });
  await expect(page.locator(".ed-trial")).toBeVisible();
  // Simulate waking a suspended tab with a stale socket. Restore time
  // before the new WebSocket finishes opening.
  const waking = await page.evaluate(() => {
    const before = Date.now;
    try {
      Date.now = () => before() + 90000;
      window.dispatchEvent(new Event("focus"));
      return document.querySelector(".ed-note")?.textContent;
    } finally {
      Date.now = before;
    }
  });
  expect(waking).toContain("Reconnecting");
  await expect(account).toContainText("Apple");
  await expect(where).toContainText("Moss Vault");
  await page.getByText(/Find the exit/).click();
  await expect(where).toContainText("Hearthwick");
  await page.goto("/friends/");
  console.log(
    "Emberdeep recovered from dropped and stalled actions and offline play interruption",
  );
}

// Only the OIDC provider is simulated. Successful renewal must connect to
// the isolated database with the original identity, without reloading a tab.
export async function renewWorld(page: Page, token: string) {
  const baseURL = new URL(page.url()).origin;
  const browser = page.context().browser()!;
  const authority = "https://auth.spacetimedb.com/oidc";
  const { sub } = JSON.parse(
    Buffer.from(token.split(".")[1], "base64url").toString(),
  );
  for (const mode of ["shared", "denied", "wake", "refresh"]) {
    const allowed = mode !== "denied";
    const refresh = mode === "refresh";
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
      storageState: {
        cookies: [],
        origins: [
          {
            origin: baseURL,
            localStorage: [
              {
                name: "oidc.user:" + authority + ":local",
                value: JSON.stringify({
                  id_token: refresh
                    ? token.split(".").slice(0, 2).join(".") + ".fixture"
                    : "expired-fixture",
                  refresh_token: refresh ? "fixture-refresh" : undefined,
                  scope: "openid profile email",
                  expires_at: Date.now() / 1000 + 3600,
                  profile: { sub, exp: Math.floor(Date.now() / 1000) - 1 },
                }),
              },
            ],
          },
        ],
      },
    });
    let attempts = 0,
      discovery = 0;
    try {
      await context.route(authority + "/**", async (route) => {
        const u = new URL(route.request().url());
        if (u.pathname.endsWith("/openid-configuration")) {
          if (mode === "wake" && ++discovery === 1)
            return route.abort("internetdisconnected");
          return route.fulfill({
            json: {
              issuer: authority,
              authorization_endpoint: authority + "/auth",
              token_endpoint: authority + "/token",
            },
          });
        }
        if (u.pathname.endsWith("/auth")) {
          attempts++;
          expect(u.searchParams.get("prompt")).toBe("none");
          const location = new URL(baseURL + "/callback/");
          location.searchParams.set("state", u.searchParams.get("state")!);
          location.searchParams.set(
            allowed ? "code" : "error",
            allowed ? "fixture" : "login_required",
          );
          return route.fulfill({
            status: 302,
            headers: { location: location.href },
          });
        }
        if (u.pathname.endsWith("/token")) {
          if (refresh) {
            attempts++;
            const body = new URLSearchParams(route.request().postData()!);
            expect(body.get("grant_type")).toBe("refresh_token");
            expect(body.get("refresh_token")).toBe("fixture-refresh");
          }
          return route.fulfill({
            json: {
              token_type: "Bearer",
              scope: "openid profile email",
              access_token: "fixture",
              id_token: token,
              expires_in: 3600,
            },
          });
        }
        await route.abort();
      });
      const game = await context.newPage();
      if (mode === "wake" || refresh) {
        await game.addInitScript(() =>
          Object.defineProperty(document, "hidden", {
            configurable: true,
            value: true,
          }),
        );
        await game.goto("/emberdeep/");
        await expect(game.locator("#account")).toContainText("Reconnecting");
        expect(attempts).toBe(0);
        await game.evaluate(() => {
          Reflect.deleteProperty(document, "hidden");
          document.dispatchEvent(new Event("visibilitychange"));
          window.dispatchEvent(new Event("focus"));
        });
        await expect(game.locator("#account")).toContainText("Apple", {
          timeout: 12000,
        });
        await expect(game.locator(".ed-location")).toContainText("Hearthwick");
        if (!refresh) expect(discovery).toBe(2);
      } else if (allowed) {
        const other = await context.newPage();
        await Promise.all([game.goto("/emberdeep/"), other.goto("/friends/")]);
        await expect(game.locator(".ed-location")).toContainText("Hearthwick", {
          timeout: 12000,
        });
        await expect(other.locator("#account")).toContainText("Apple");
      } else {
        await game.goto("/emberdeep/");
        await game
          .getByRole("button", { name: "Sign in again" })
          .click({ timeout: 12000 });
        await expect(game.locator("#login")).toBeVisible();
        await expect(game.getByText("Try solo")).toHaveCount(0);
      }
      expect(attempts).toBe(1);
    } finally {
      await context.close();
    }
  }
  console.log(
    "Wake after network loss, refresh token, two-tab renewal and sign-in fallback passed with a fixture provider",
  );
}
