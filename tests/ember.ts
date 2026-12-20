import {
  locate,
  sites,
  keyFor,
  spawn,
  distance,
  bearing,
  node,
} from "../spacetimedb/src/ember";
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
  await assert.rejects(act(a, "move", 420));
  await assert.rejects(act(b, "use", 1, 1));
  await assert.rejects(
    a.reducers.recordProgress({ ...enter, points: 10, badge: "" }),
  );
  const barrel = locate(0, "b");
  const race = await Promise.allSettled([
    act(a, "use", barrel),
    act(b, "use", barrel),
  ]);
  assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
  await wait(
    () =>
      Object.keys(hero(a).finds).length + Object.keys(hero(b).finds).length ===
      1,
  );
  const saved = hero(a).finds;
  const travel = async (c: DbConnection, x: number, y: number, stop = 35) => {
    for (let i = 0; i < 42; i++) {
      const h = hero(c);
      if (distance(h, { x, y }) <= stop) return;
      await act(c, "move", bearing(x - h.x, y - h.y));
    }
    throw Error("Failed to reach destination");
  };
  const seller = Object.keys(saved).length ? a : b;
  const sample = Number(Object.keys(hero(seller).finds)[0]);
  await assert.rejects(act(seller, "list", sample));
  await travel(seller, 478, 285);
  await act(seller, "list", sample);
  const listing = hero(seller).lot;
  assert.ok(listing > 0);
  await wait(
    () =>
      !!JSON.parse([...observer.db.realmState.iter()][0].data)[
        "market/" + listing
      ],
  );
  await assert.rejects(
    act(seller === a ? b : a, "withdraw", listing * 32 + sample),
  );
  await act(seller, "withdraw", listing * 32 + sample);
  await assert.rejects(act(seller, "withdraw", listing * 32 + sample));
  assert.equal(hero(seller).finds[sample], 1);
  await travel(seller, 356, 307, 6);
  const gate = sites[0][locate(0, "1")];
  await Promise.all(
    [a, b].map(async (c) => {
      await travel(c, gate.x, gate.y);
      await act(c, "use", gate.id);
      if (c === a) await assert.rejects(act(c, "use", locate(1, "q")));
      const { x, y } = spawn(1);
      await travel(c, x + 111, y, 5 + 5);
    }),
  );
  const id = locate(1, "g"),
    key = keyFor(1, id);
  const read = () => JSON.parse([...b.db.realmState.iter()][0].data)[key];
  const attack = async (c: DbConnection) => {
    for (let i = 0; i < 8; i++) {
      if (!read()) {
        while (node({}, 1, id, Date.now() + 120).phase > 1450)
          await new Promise((r) => setTimeout(r, 65));
      }
      const h = hero(c),
        enemy = node({}, 1, id, Date.now() + 115);
      await act(c, "strike", bearing(enemy.x - h.x, enemy.y - h.y));
      if (read()) return;
      await new Promise((r) => setTimeout(r, 380));
    }
  };
  await attack(a);
  await wait(() => read()?.hp === 2);
  for (let i = 0; i < 6 && !read()?.until; i++) {
    await attack(b);
    await new Promise((r) => setTimeout(r, 380));
  }
  await wait(() => hero(b).kills === 1);
  assert.equal(hero(a).kills, 0);
  assert.equal(hero(b).renown, 10);
  const ally = [...b.db.explorers.iter()].find((p) => p.name === "Ember")!.seat;
  await assert.rejects(act(b, "aid", ally));
  a.disconnect();
  b.disconnect();
  await wait(() => observer.db.explorers.count() === 0n);
  const resume = await connect(aToken);
  await resume.reducers.playAs(enter);
  await wait(() => resume.db.myHeroes.count() === 1n);
  assert.deepEqual(hero(resume).finds, saved);
  assert.equal(hero(resume).z, 1);
  assert.ok(hero(resume).x > 210);
  const realm = JSON.parse([...resume.db.realmState.iter()][0].data);
  assert.ok(realm[key].until > Date.now());
  assert.ok(realm[keyFor(0, barrel)].until > Date.now() + 2400000);
  resume.disconnect();
  await wait(() => observer.db.explorers.count() === 0n);
  console.log(
    "Shared barrel race, private hero, blocked cheating, co-op damage and persistence after last exit passed",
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
  await a.getByRole("button", { name: /Visit Copper Kettle/ }).click();
  await expect(guest.locator(".ed-location")).toContainText("Copper Kettle", {
    timeout: 8000,
  });
  await b.getByRole("button", { name: /Follow to Copper Kettle/ }).click();
  await expect(b.locator(".ed-location")).toContainText("Copper Kettle", {
    timeout: 8000,
  });
  await a.getByRole("button", { name: /Find Pepper/ }).click();
  await expect(a.locator(".ed-tale")).toContainText("Pepper’s tag");
  await expect(b.locator(".ed-tale")).toContainText("A sailor’s cat");
  await expect(guest.locator(".ed button")).toHaveCount(0);
  for (const p of [a, b]) {
    await p.getByRole("button", { name: /Step outside/ }).click();
    await expect(p.locator(".ed-location")).toContainText("Hearthwick");
  }
  await a.getByRole("button", { name: /Visit Tide Archive/ }).click();
  await a.getByRole("button", { name: /Examine the painted tide/ }).click();
  await expect(b.getByRole("button", { name: /^Hush Foundry/ })).toBeVisible({
    timeout: 8000,
  });
  await expect(b.locator(".ed-tale")).toContainText("A sailor’s cat");
  await a.getByRole("button", { name: /Step outside/ }).click();
  await expect(a.locator(".ed-location")).toContainText("Hearthwick");
  await b.getByRole("button", { name: "Players", exact: true }).click();
  console.log(
    "Shared inn, guest view, private clues and persistent foundry door passed",
  );
  await a.getByText(/Moss Vault · Easy/).click();
  await a.getByText("Enter dungeon").click();
  await expect(guest.locator(".ed-note")).toContainText("Moss Vault");
  await b.getByText(/Follow to Moss Vault/).click();
  await b.getByText("Enter dungeon").click();
  await expect(b.locator(".ed-location")).toContainText("Moss Vault");
  await a.locator(".ed-trial button").filter({ hasText: "Root" }).click();
  await expect(b.locator(".ed-trial .lit")).toContainText("Root", {
    timeout: 10000,
  });
  await expect(guest.locator(".ed button")).toHaveCount(0);
  await a.goto("/friends/");
  await expect(guest.getByText("Game closed")).toBeVisible();
  await guest.close();
  await expect(b.locator(".ed-location")).toContainText("Moss Vault");
  await b.goto("/friends/");
  await a.goto("/emberdeep/");
  await expect(a.locator(".ed-location")).toContainText("Moss Vault");
  await expect(a.locator(".ed-trial .lit")).toContainText("Root");
  await a.getByText(/Find the exit/).click();
  await expect(a.locator(".ed-location")).toContainText("Hearthwick", {
    timeout: 10000,
  });
  await a.goto("/friends/");
  console.log(
    "Emberdeep Watch, Join, shared stone puzzle, hostless play and return passed",
  );
}
