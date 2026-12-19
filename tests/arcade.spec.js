import { test, expect } from "@playwright/test";
import { existsSync } from "node:fs";
test("Pages entries, direct refresh, full round and cached offline play", async ({ page, context, }) => {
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
    const paths = await page.evaluate(async () => Promise.all((await caches.keys()).flatMap(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname))));
    expect(paths.flat()).toContain("/whack-a-mole/");
    expect(paths.flat()).not.toContain("/callback/");
});
test("phone navigation, guest settings and no automatic permission", async ({ page, }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.addInitScript(() => {
        Notification.requestPermission = async () => {
            localStorage.setItem("permission-requested", "yes");
            return "denied";
        };
    });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Whack-a-Mole" })).toBeVisible();
    await page.getByLabel("Menu").click();
    await page.getByText("Friends", { exact: true }).click();
    await page.getByLabel("Settings").click();
    await expect(page.getByRole("switch")).toBeDisabled();
    expect(await page.evaluate(() => localStorage.getItem("permission-requested"))).toBeNull();
    await page.getByLabel("Close").click();
    await page.getByLabel("Menu").click();
    await page.getByText("Home", { exact: true }).click();
    await page.getByText("Play now").click();
    await expect(page).toHaveURL(/\/whack-a-mole\/$/);
});
