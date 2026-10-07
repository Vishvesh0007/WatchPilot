import { chromium } from "@playwright/test";
import path from "node:path";

const artifactDir = "C:\\Users\\lenovo\\.gemini\\antigravity-ide\\brain\\a7a31455-1284-4c24-acfa-f8188f2d80d4";

async function main() {
  const browser = await chromium.launch();

  // 1. Title Detail Desktop 1280px Dark Mode
  const contextDesktopDark = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    colorScheme: "dark",
  });
  const pageTitleDark = await contextDesktopDark.newPage();
  await pageTitleDark.goto("http://localhost:3000/title/movie-spirited-away-2001", {
    waitUntil: "networkidle",
  });
  await pageTitleDark.screenshot({
    path: path.join(artifactDir, "sprint2_title_desktop_dark_1280.png"),
    fullPage: false,
  });

  // 2. Title Detail Trailer Modal Open
  const trailerBtn = pageTitleDark.getByRole("button", { name: /Watch Trailer/i });
  if (await trailerBtn.isVisible()) {
    await trailerBtn.click();
    await pageTitleDark.waitForTimeout(600);
    await pageTitleDark.screenshot({
      path: path.join(artifactDir, "sprint2_title_trailer_modal.png"),
    });
    // close trailer
    const closeBtn = pageTitleDark.getByRole("button", { name: /Close trailer/i });
    if (await closeBtn.isVisible()) await closeBtn.click();
    await pageTitleDark.waitForTimeout(300);
  }

  // Scroll down to availability table and capture full table
  const whereToWatchSection = pageTitleDark.locator("#where-to-watch");
  if (await whereToWatchSection.isVisible()) {
    await whereToWatchSection.scrollIntoViewIfNeeded();
    await pageTitleDark.waitForTimeout(400);
    await pageTitleDark.screenshot({
      path: path.join(artifactDir, "sprint2_title_availability_table.png"),
    });
  }

  // 3. Title Detail Desktop 1280px Light Mode
  const contextDesktopLight = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    colorScheme: "light",
  });
  const pageTitleLight = await contextDesktopLight.newPage();
  await pageTitleLight.goto("http://localhost:3000/title/movie-spirited-away-2001", {
    waitUntil: "networkidle",
  });
  const themeToggle = pageTitleLight.getByLabel(/Toggle color theme/i);
  if (await themeToggle.isVisible()) {
    await themeToggle.click();
    await pageTitleLight.waitForTimeout(400);
  }
  await pageTitleLight.screenshot({
    path: path.join(artifactDir, "sprint2_title_desktop_light_1280.png"),
    fullPage: false,
  });

  // 4. Title Detail Tablet 768px
  const contextTablet = await browser.newContext({
    viewport: { width: 768, height: 1024 },
    colorScheme: "dark",
  });
  const pageTablet = await contextTablet.newPage();
  await pageTablet.goto("http://localhost:3000/title/movie-spirited-away-2001", {
    waitUntil: "networkidle",
  });
  await pageTablet.screenshot({
    path: path.join(artifactDir, "sprint2_title_tablet_768.png"),
    fullPage: false,
  });

  // 5. Title Detail Mobile 360px
  const contextMobile = await browser.newContext({
    viewport: { width: 360, height: 780 },
    colorScheme: "dark",
  });
  const pageMobile = await contextMobile.newPage();
  await pageMobile.goto("http://localhost:3000/title/movie-spirited-away-2001", {
    waitUntil: "networkidle",
  });
  await pageMobile.screenshot({
    path: path.join(artifactDir, "sprint2_title_mobile_360.png"),
    fullPage: false,
  });

  // 6. Admin Sign In and Dashboard
  const pageAdmin = await contextDesktopDark.newPage();
  await pageAdmin.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
  await pageAdmin.locator("#email").fill("admin@watchpilot.example");
  await pageAdmin.locator("#role").selectOption("ADMIN");
  await pageAdmin.getByRole("button", { name: /Continue/i }).click();
  try {
    await pageAdmin.waitForURL("**/admin**", { timeout: 5000 });
  } catch {
    await pageAdmin.goto("http://localhost:3000/admin");
  }
  await pageAdmin.screenshot({
    path: path.join(artifactDir, "sprint2_admin_dashboard.png"),
    fullPage: false,
  });

  // 7. Admin Where to Watch Editor & Rejection Banner
  await pageAdmin.goto("http://localhost:3000/admin/titles/movie-spirited-away-2001/availability", {
    waitUntil: "networkidle",
  });
  const urlInput = pageAdmin.getByPlaceholder(/https:\/\/www\.netflix\.com\/title/i);
  await urlInput.fill("https://pirate-streaming-site.com/movie/spirited-away");
  const submitBtn = pageAdmin.getByRole("button", { name: /Verify & Add Link/i });
  await submitBtn.click();
  await pageAdmin.waitForTimeout(600);
  await pageAdmin.screenshot({
    path: path.join(artifactDir, "sprint2_admin_security_rejection.png"),
    fullPage: false,
  });

  // 8. Admin Image Asset Manager with crop preview
  await pageAdmin.goto("http://localhost:3000/admin/images", { waitUntil: "networkidle" });
  await pageAdmin.screenshot({
    path: path.join(artifactDir, "sprint2_admin_images_crops.png"),
    fullPage: false,
  });

  // 9. Admin Providers Allowlist
  await pageAdmin.goto("http://localhost:3000/admin/providers", { waitUntil: "networkidle" });
  await pageAdmin.screenshot({
    path: path.join(artifactDir, "sprint2_admin_providers.png"),
    fullPage: false,
  });

  // 10. Admin Audit Log
  await pageAdmin.goto("http://localhost:3000/admin/audit-log", { waitUntil: "networkidle" });
  await pageAdmin.screenshot({
    path: path.join(artifactDir, "sprint2_admin_audit_log.png"),
    fullPage: false,
  });

  await browser.close();
  console.log("All Sprint 2 verification screenshots successfully captured!");
}

main().catch((err) => {
  console.error("Failed to capture screenshots:", err);
  process.exit(1);
});
