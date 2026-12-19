import { defineConfig } from "@playwright/test";
export default defineConfig({
    testDir: "tests",
    timeout: 45000,
    use: {
        baseURL: "http://127.0.0.1:4180",
        launchOptions: { executablePath: process.env.CHROMIUM },
    },
    webServer: {
        command: "python3 -m http.server 4180 --bind 127.0.0.1 --directory dist",
        url: "http://127.0.0.1:4180/",
    },
});
