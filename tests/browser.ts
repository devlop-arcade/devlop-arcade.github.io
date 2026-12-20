import { fruitBrowser } from "./fruit";
import {smackBrowser} from "./smack";
import { interruptWorld, renewWorld } from "./recovery";
import { worldBrowser } from "./ember";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
export async function browserCheck(
  database: string,
  first: string,
  second: string,
  third: string,
) {
  process.env.VITE_CLIENT_ID = "local";
  process.env.VITE_DB_URI =
    "http://127.0.0.1:" + (process.env.TEST_DB_PORT || "3000");
  process.env.VITE_DB_NAME = database;
  const server = await createServer({
    // Serve the two-seat starter only on this loopback test server.
    plugins: [
      {
        name: "two-seat-fixture",
        transform(src, id) {
          if (id !== "\0virtual:games") return;
          return (
            "import * as starter from '/game-template/art.js';\n" +
            src.replace("export default [", "const registered=[") +
            "\nexport default [...registered,{...starter,id:'multiplayer-test',name:'Gear Test',version:'test',path:'/multiplayer-test/',maxPlayers:2,offline:false,load:()=>import('/game-template/game.js')}]"
          );
        },
      },
    ],
    server: { host: "127.0.0.1", port: 4190, strictPort: true },
  });
  await server.listen();
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
  });
  try {
    async function enter(token: string, name: string) {
      const context = await browser.newContext({
        baseURL: "http://127.0.0.1:4190",
        storageState: {
          cookies: [],
          origins: [
            {
              origin: "http://127.0.0.1:4190",
              localStorage: [
                {
                  name: "oidc.user:https://auth.spacetimedb.com/oidc:local",
                  value: JSON.stringify({
                    id_token: token,
                    expires_at: Date.now() / 1000 + 3600,
                    profile: { sub: name },
                  }),
                },
              ],
            },
          ],
        },
      });
      const page = await context.newPage();
      page.on("pageerror", (e) => console.error(e.message));
      await page.goto("/friends/");
      await page.getByLabel("Display name").fill(name, { timeout: 15000 });
      await page.getByText("Save name").click();
      await expect(page.locator("#account")).toContainText(name);
      return page;
    }
    const a = await enter(first, "Apple"),
      b = await enter(second, "Berry");
    await expect(
      b.locator(".friend").filter({ hasNotText: "Bob" }),
    ).toContainText("Apple");
    await smackBrowser(a,b,browser);
    await fruitBrowser(a, b, browser, await enter(third, "Citrus"));
    await worldBrowser(a, b, browser);
    await interruptWorld(a);
    await renewWorld(a, first);
    const tab = await a.context().newPage();
    await tab.goto("/whack-a-mole/");
    await tab.reload();
    await expect(tab.locator("#account")).toContainText("Apple");
    await expect(
      b.locator(".friend").filter({ hasNotText: "Bob" }),
    ).toContainText("Whack-a-Mole");
    const guest = await browser.newPage({
      baseURL: "http://127.0.0.1:4190",
      viewport: { width: 390, height: 844 },
    });
    await guest.goto("/friends/");
    const host = guest.locator(".friend").filter({ hasText: "Apple" });
    await expect(host.getByText("Join")).toHaveCount(0);
    await host.getByText("Watch").click();
    await expect(guest.getByText("Watching Apple")).toBeVisible();
    await tab.getByText("Start game").click();
    await tab.locator(".up").click();
    await expect(guest.locator(".stats b").first()).toHaveText("1");
    await expect(guest.locator(".holes button").first()).toBeDisabled();
    await tab.close();
    await expect(guest.getByText("Game closed")).toBeVisible();
    const spark = await a.context().newPage();
    await spark.goto("/spark-tap/");
    await guest.goto("/friends/");
    const player = guest
      .locator(".friend")
      .filter({ hasText: "Apple" })
      .filter({ hasText: "Spark Tap" });
    await player.getByText("Watch").click();
    await expect(guest.getByText("Watching Apple")).toBeVisible();
    await expect(guest.locator(".spark-tap button")).toHaveCount(0);
    await spark.getByText("Start round").click();
    await expect(guest.locator(".st-orb")).toBeVisible();
    for (let i = 0; i < 24; i++) {
      const orb = spark.locator(".st-orb");
      await expect(orb).toBeVisible();
      const pos = (await orb.boundingBox())!;
      await spark.mouse.click(pos.x + pos.width / 2, pos.y + pos.height / 2);
      if (!i)
        await expect(guest.locator(".st-stats b").first()).not.toHaveText("0");
    }
    await expect(guest.getByText("Round complete")).toBeVisible();
    await expect(guest.locator(".standing")).toContainText("Apple");
    await expect(guest.locator(".st-stats b").first()).toHaveText(
      await spark.locator(".st-stats b").first().innerText(),
    );
    await spark.close();
    await expect(guest.getByText("Game closed")).toBeVisible();
    console.log(
      "Spark Tap signed-in round, live guest spectator and public score passed",
    );
    await guest.close();
    console.log("Live guest watch, touch score and host disconnect passed");
    await expect(
      b.locator(".friend").filter({ hasNotText: "Bob" }),
    ).toContainText("In the lobby");
    await a.locator("#account").click();
    await a.getByLabel("Display name").fill("Apricot");
    await a.getByText("Save name").click();
    await expect(
      b.locator(".friend").filter({ hasNotText: "Bob" }),
    ).toContainText("Apricot");
    await a.setViewportSize({ width: 390, height: 844 });
    await a.locator("#account").click();
    for (const name of ["Avery", "Cam"]) {
      await a.locator("#add").click();
      await a.getByLabel("Display name").fill(name);
      await a.getByText("Create profile").click();
      await expect(
        a.locator(".profile").filter({ hasText: name }),
      ).toBeVisible();
    }
    await a.locator(".profile").filter({ hasText: "Avery" }).click();
    await expect(a.locator("#account")).toContainText("Avery");
    await a.reload();
    await expect(a.locator("#account")).toContainText("Avery");
    await expect(b.locator(".friend").filter({ hasText: "Avery" })).toHaveCount(
      1,
    );
    const sibling = await a.context().newPage();
    await sibling.goto("/friends/");
    await expect(sibling.locator("#account")).toContainText("Avery");
    await sibling.locator("#account").click();
    await sibling.locator(".profile").filter({ hasText: "Cam" }).click();
    await expect(sibling.locator("#account")).toContainText("Cam");
    await expect(a.locator("#account")).toContainText("Avery");
    await expect(b.locator(".friend").filter({ hasText: "Cam" })).toHaveCount(
      1,
    );
    await sibling.goto("/multiplayer-test/");
    await expect(sibling.locator("output")).toContainText("Cam");
    await a
      .locator(".friend")
      .filter({ hasText: "Cam" })
      .getByText("Join")
      .click();
    await expect(a.locator("output")).toContainText("Avery");
    await a.getByText("Wind gear").click();
    await expect(sibling.locator("output")).toContainText("Avery · 1");
    await expect(sibling.locator(".standing")).toContainText("Avery");
    await expect(
      b.locator(".friend").filter({ hasText: "Cam" }).getByText("Join"),
    ).toHaveCount(0);
    await b
      .locator(".friend")
      .filter({ hasText: "Cam" })
      .getByText("Watch")
      .click();
    await expect(b.locator("output")).toContainText("Avery · 1");
    await expect(b.getByText("Wind gear")).toBeHidden();
    await expect(b.getByText("Wind gear")).toBeDisabled();
    await a.getByText("Wind gear").click();
    await expect(b.locator("output")).toContainText("Avery · 2");
    await sibling.close();
    await expect(a.locator("output")).toContainText("Match ended");
    await expect(a.getByText("Wind gear")).toBeHidden();
    await b.goto("/friends/");
    await a.goto("/friends/");
    await expect(a.locator("#account")).toContainText("Avery");
    console.log(
      "Starter join through Friends, live seat updates, scoring and teardown passed",
    );
    await expect(b.locator(".friend").filter({ hasText: "Cam" })).toHaveCount(
      0,
    );
    console.log("Family profile creation, reload and independent tabs passed");
    await a.locator("#account").click();
    await a.getByText("Sign out").click();
    await expect(
      b.locator(".friend").filter({ hasNotText: "Bob" }),
    ).toHaveCount(0);
    console.log("Browser sessions and two-tab presence passed");
  } finally {
    await browser.close();
    await server.close();
  }
}
