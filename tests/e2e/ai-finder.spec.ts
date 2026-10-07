import { test, expect } from "@playwright/test";

test.describe("AI Finder & Personalization Flow", () => {
  test("Decision strip AI free-text mode produces recommendation and handles feedback", async ({
    page,
  }) => {
    // 1. Visit homepage
    await page.goto("/");
    await expect(page).toHaveTitle(/WatchPilot/);

    const strip = page.locator('section[aria-label="Decision Strip Discovery Engine"]');
    await expect(strip).toBeVisible();

    // 2. Toggle to AI mode
    const aiToggleBtn = strip.getByRole("button", { name: "AI" });
    if (await aiToggleBtn.isVisible()) {
      await aiToggleBtn.click();
    }

    // 3. Enter natural language query
    const textarea = strip.locator("#ds-freetext");
    await expect(textarea).toBeVisible();
    await textarea.fill("An emotional animated movie under 2 hours");

    // 4. Click Find
    const findBtn = strip.locator("#decision-strip-find-btn");
    await findBtn.click();

    // 5. Assert result card appears
    const pickCard = strip.locator('[aria-live="polite"]');
    await expect(pickCard).toBeVisible({ timeout: 10000 });
    await expect(pickCard.getByText(/% Fit/i)).toBeVisible();

    // 6. Test feedback actions (Save, Another pick)
    const saveBtn = pickCard.getByRole("button", { name: /Save/i });
    await expect(saveBtn).toBeVisible();
    await saveBtn.click();

    const anotherBtn = pickCard.getByRole("button", { name: /Another pick/i });
    if (await anotherBtn.isVisible()) {
      await anotherBtn.click();
      await expect(pickCard).toBeVisible();
    }

    // Capture light mode screenshot
    await page.evaluate(() => {
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("light");
      document.documentElement.setAttribute("data-theme", "light");
    });
    await page.waitForTimeout(500);
    await page.screenshot({
      path: "C:/Users/lenovo/.gemini/antigravity-ide/brain/a7a31455-1284-4c24-acfa-f8188f2d80d4/sprint4_ai_decision_strip_light_1280.png",
    });
  });

  test("Decision strip is responsive at 360, 768, and 1280 viewports", async ({
    page,
  }) => {
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      await page.waitForLoadState("domcontentloaded");

      const strip = page.locator('section[aria-label="Decision Strip Discovery Engine"]');
      await expect(strip).toBeVisible();

      // Trigger a pick
      const findBtn = strip.locator("#decision-strip-find-btn");
      await expect(findBtn).toBeVisible();
      await findBtn.click();

      const pickCard = strip.locator('[aria-live="polite"]');
      await expect(pickCard).toBeVisible({ timeout: 10000 });
    }
  });

  test("Admin can navigate to Site Settings and view AI Finder control", async ({
    page,
  }) => {
    // 0. Sign in as Admin
    await page.goto("/login");
    await page.locator("#email").fill("admin@watchpilot.example");
    await page.locator("#role").selectOption("ADMIN");
    await page.getByRole("button", { name: /Continue/i }).click();
    await page.waitForURL("/admin");

    await page.goto("/admin/settings");
    await expect(page.getByText("Site Settings & Controls")).toBeVisible();
    await expect(page.getByText("AI Recommendation Finder")).toBeVisible();

    const toggleBtn = page.locator("#admin-toggle-ai-btn");
    await expect(toggleBtn).toBeVisible();

    // Screenshot: Admin Settings Active
    await page.screenshot({
      path: "C:/Users/lenovo/.gemini/antigravity-ide/brain/a7a31455-1284-4c24-acfa-f8188f2d80d4/sprint4_admin_settings_active.png",
    });

    // Toggle AI Finder OFF
    await toggleBtn.click();
    await expect(page.getByText(/AI Finder has been disabled/i)).toBeVisible();

    // Screenshot: Admin Settings Toggled (Disabled)
    await page.screenshot({
      path: "C:/Users/lenovo/.gemini/antigravity-ide/brain/a7a31455-1284-4c24-acfa-f8188f2d80d4/sprint4_admin_settings_toggled.png",
    });

    // Restore back to ON
    await toggleBtn.click();
    await expect(page.getByText(/AI Finder has been enabled/i)).toBeVisible();
  });
});

