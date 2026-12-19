import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
export async function browserCheck(database, first, second) {
    process.env.VITE_CLIENT_ID = "local";
    process.env.VITE_DB_URI = "http://127.0.0.1:3000";
    process.env.VITE_DB_NAME = database;
    const server = await createServer({
        server: { host: "127.0.0.1", port: 4190, strictPort: true },
    });
    await server.listen();
    const browser = await chromium.launch({
        executablePath: process.env.CHROMIUM,
    });
    try {
        async function enter(token, name) {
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
                                        profile: {},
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
        const a = await enter(first, "Apple"), b = await enter(second, "Berry");
        await expect(b.locator(".friend").filter({ hasNotText: "Bob" })).toContainText("Apple");
        const tab = await a.context().newPage();
        await tab.goto("/whack-a-mole/");
        await tab.reload();
        await expect(tab.locator("#account")).toContainText("Apple");
        await expect(b.locator(".friend").filter({ hasNotText: "Bob" })).toContainText("Whack-a-Mole");
        await tab.close();
        await expect(b.locator(".friend").filter({ hasNotText: "Bob" })).toContainText("In the lobby");
        await a.locator("#account").click();
        await a.getByLabel("Display name").fill("Apricot");
        await a.getByText("Save name").click();
        await expect(b.locator(".friend").filter({ hasNotText: "Bob" })).toContainText("Apricot");
        await a.locator("#account").click();
        await a.getByText("Sign out").click();
        await expect(b.locator(".friend").filter({ hasNotText: "Bob" })).toHaveCount(0);
        console.log("Browser sessions and two-tab presence passed");
    }
    finally {
        await browser.close();
        await server.close();
    }
}
