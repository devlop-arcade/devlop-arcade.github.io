import { chromium } from "@playwright/test";
import { emblem } from "../kit/pixels.js";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
  for (const size of [192, 512]) {
    const page = await browser.newPage({
      viewport: { width: size, height: size },
    });
    await page.setContent(
      "<style>body{margin:0;background:radial-gradient(#36313a,#10131c 69%)}svg{width:100%;display:block}</style>" +
        emblem,
    );
    await page.screenshot({ path: "public/icon-" + size + ".png" });
  }
} finally {
  await browser.close();
}
