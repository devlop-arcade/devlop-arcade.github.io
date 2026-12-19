import assert from "node:assert/strict";
import type { DbConnection } from "../src/bindings";
import type { Page, Browser } from "@playwright/test";
import { expect } from "@playwright/test";
import type { Hero } from "../spacetimedb/src/ember";

export async function sharedWorld(
  connect: (token: string) => Promise<DbConnection>,
  aToken: string,
  bToken: string,
  observer: DbConnection,
  wait: (fn: () => boolean) => Promise<void>,
) {
  const a = await connect(aToken),
    b = await connect(bToken);
  const enter = { game: "emberdeep", slot: 0 };
  const act = async (
    c: DbConnection,
    action: string,
    target: number,
    slot = 0,
  ) => {
    await new Promise((r) => setTimeout(r, 110));
    return c.reducers.venture({ action, target, slot });
  };
  const hero = (c: DbConnection) =>
    JSON.parse([...c.db.myHeroes.iter()][0].data) as Hero;
  for (const [c, name] of [
    [a, "Ember"],
    [b, "Stone"],
  ] as const) {
    await c.reducers.playAs(enter);
    await c.reducers.setName({ name });
    await act(c, "create", name === "Ember" ? 42 : 15);
  }
  await wait(() => observer.db.explorers.count() === 2n);
  assert.equal(observer.db.myHeroes.count(), 0n);
  assert.equal(a.db.myHeroes.count(), 1n);
  assert.equal(hero(b).look, 15);
  await assert.rejects(act(observer, "step", 55));
  await assert.rejects(act(a, "create", 4));
  await assert.rejects(act(a, "step", 17));
  await assert.rejects(act(a, "step", 67));
  await assert.rejects(
    a.reducers.recordProgress({ ...enter, points: 100, badge: "" }),
  );
  await assert.rejects(act(b, "use", 53, 1));
  await Promise.all(
    [a, b].map(async (c) => {
      await act(c, "step", 55);
      await act(c, "step", 54);
    }),
  );
  const chop = await Promise.allSettled([act(a, "use", 53), act(b, "use", 53)]);
  assert.equal(chop.filter((x) => x.status === "fulfilled").length, 1);
  await wait(() => hero(a).pack.wood + hero(b).pack.wood === 1);
  const saved = hero(a).pack.wood;
  await Promise.all(
    [a, b].map(async (c) => {
      for (const pos of [55, 42, 29]) await act(c, "step", pos);
      await act(c, "use", 16);
      for (const pos of [121, 108, 95]) await act(c, "step", pos);
    }),
  );
  await act(a, "use", 94);
  await wait(
    () => JSON.parse([...b.db.realmState.iter()][0].data)["1/94"]?.hp === 2,
  );
  await act(b, "use", 94);
  await assert.rejects(act(a, "use", 94));
  await wait(() => hero(b).kills === 1);
  assert.equal(hero(a).kills, 0);
  assert.equal(hero(b).renown, 10);
  const ally = [...b.db.explorers.iter()].find((x) => x.name === "Ember")!.seat;
  await assert.rejects(act(b, "aid", ally));
  for (const pos of [108, 121, 122, 123]) await act(b, "step", pos);
  await act(b, "use", 124);
  await act(b, "use", 124);
  for (const pos of [124, 125, 126, 127]) await act(b, "step", pos);
  await act(b, "use", 128);
  await assert.rejects(act(b, "aid", ally));
  for (const pos of [108, 121, 122, 123, 124, 125, 126])
    await act(a, "step", pos);
  await act(b, "aid", ally);
  await wait(() => hero(a).hp === 20 && hero(b).pack.potions === 0);
  console.log("Co-op healing checks distance and consumes exactly one tonic");
  a.disconnect();
  b.disconnect();
  await wait(() => observer.db.explorers.count() === 0n);
  const resume = await connect(aToken);
  await resume.reducers.playAs(enter);
  await wait(() => resume.db.myHeroes.count() === 1n);
  assert.equal(hero(resume).pack.wood, saved);
  assert.equal(hero(resume).z, 1);
  assert.equal(hero(resume).p, 126);
  assert.ok(
    JSON.parse([...resume.db.realmState.iter()][0].data)["1/94"].until > 0,
  );
  resume.disconnect();
  await wait(() => observer.db.explorers.count() === 0n);
  console.log(
    "Shared harvest race, private hero, blocked cheating, co-op damage and persistence after last exit passed",
  );
}
export async function worldBrowser(a: Page, b: Page, browser: Browser) {
  const guest = await browser.newPage();
  await a.goto("/emberdeep/");
  await a.getByText("Ranger", { exact: true }).click();
  await a.getByText("Enter world").click();
  await expect(a.locator(".ed-location")).toContainText("Hearthwick");
  const row = b
    .locator(".friend")
    .filter({ hasText: "Apple" })
    .filter({ hasText: "Emberdeep" });
  await row.getByText("Join").click();
  await b.getByText("Enter world").click();
  await expect(b.locator(".ed-list")).toContainText("Apple");
  await guest.goto(new URL("/friends/", a.url()).href);
  await guest
    .locator(".friend")
    .filter({ hasText: "Apple" })
    .getByText("Watch")
    .click();
  await expect(guest.locator(".ed-note")).toContainText("Watching Apple");
  await expect(guest.locator(".ed button")).toHaveCount(0);
  await a.getByText(/Moss Vault · Easy/).click();
  await a.getByText("Enter dungeon").click();
  await expect(guest.locator(".ed-note")).toContainText("Moss Vault");
  await b.getByText(/Follow to Moss Vault/).click();
  await b.getByText("Enter dungeon").click();
  await expect(b.locator(".ed-location")).toContainText("Moss Vault");
  await a.goto("/friends/");
  await expect(guest.getByText("Game closed")).toBeVisible();
  await guest.close();
  await expect(b.locator(".ed-location")).toContainText("Moss Vault");
  await b.goto("/friends/");
  await a.goto("/emberdeep/");
  await expect(a.locator(".ed-location")).toContainText("Moss Vault");
  await a.getByText(/Find the exit/).click();
  await expect(a.locator(".ed-location")).toContainText("Hearthwick");
  await a.goto("/friends/");
  console.log(
    "Emberdeep Watch, Join, follow to a dungeon, hostless play and return passed",
  );
}
