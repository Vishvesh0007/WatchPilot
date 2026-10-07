import { chromium } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";

const artifactDir = "C:\\Users\\lenovo\\.gemini\\antigravity-ide\\brain\\a7a31455-1284-4c24-acfa-f8188f2d80d4";

async function main() {
  const browser = await chromium.launch();

  // 1. Desktop 1280px Dark Mode
  const contextDesktopDark = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    colorScheme: "dark",
  });
  const pageDark = await contextDesktopDark.newPage();
  await pageDark.goto("http://localhost:3000", { waitUntil: "networkidle" });
  await pageDark.screenshot({
    path: path.join(artifactDir, "sprint1_desktop_dark_1280.png"),
    fullPage: false,
  });

  // Test Decision Strip Pick
  const strip = pageDark.locator('section[aria-label="Decision Strip Discovery Engine"]');
  if (await strip.isVisible()) {
    await strip.getByRole("button", { name: "Emotional" }).click();
    await strip.getByRole("button", { name: "Under 2h" }).click();
    await strip.getByRole("button", { name: /Find Me Something/i }).click();
    await pageDark.waitForTimeout(500);
    await pageDark.screenshot({
      path: path.join(artifactDir, "sprint1_decision_strip_picked.png"),
    });
  }

  // 2. Desktop 1280px Light Mode
  const contextDesktopLight = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    colorScheme: "light",
  });
  const pageLight = await contextDesktopLight.newPage();
  await pageLight.goto("http://localhost:3000", { waitUntil: "networkidle" });
  // Click theme toggle to set light
  const themeBtn = pageLight.getByLabel(/Toggle color theme/i);
  if (await themeBtn.isVisible()) {
    await themeBtn.click();
    await pageLight.waitForTimeout(300);
  }
  await pageLight.screenshot({
    path: path.join(artifactDir, "sprint1_desktop_light_1280.png"),
    fullPage: false,
  });

  // 3. Tablet 768px
  const contextTablet = await browser.newContext({
    viewport: { width: 768, height: 1024 },
    colorScheme: "dark",
  });
  const pageTablet = await contextTablet.newPage();
  await pageTablet.goto("http://localhost:3000", { waitUntil: "networkidle" });
  await pageTablet.screenshot({
    path: path.join(artifactDir, "sprint1_tablet_768.png"),
    fullPage: false,
  });

  // 4. Mobile 360px
  const contextMobile = await browser.newContext({
    viewport: { width: 360, height: 740 },
    colorScheme: "dark",
  });
  const pageMobile = await contextMobile.newPage();
  await pageMobile.goto("http://localhost:3000", { waitUntil: "networkidle" });
  await pageMobile.screenshot({
    path: path.join(artifactDir, "sprint1_mobile_360.png"),
    fullPage: false,
  });

  // 5. Search Results page
  const pageSearch = await contextDesktopDark.newPage();
  await pageSearch.goto("http://localhost:3000/search?q=Your%20Name", { waitUntil: "networkidle" });
  await pageSearch.screenshot({
    path: path.join(artifactDir, "sprint1_search_results.png"),
    fullPage: false,
  });

  await browser.close();
  console.log("All verification screenshots successfully captured!");
}

main().catch((err) => {
  console.error("Failed to capture screenshots:", err);
  process.exit(1);
});
