import { test, expect } from "@playwright/test";

test.describe("Decision Strip Flow", () => {
  test("home -> Decision Strip -> select mood & time -> get pick -> view title", async ({
    page,
  }) => {
    // 1. Visit homepage
    await page.goto("/");
    await expect(page).toHaveTitle(/WatchPilot/);

    // 2. Locate Decision Strip
    const strip = page.locator('section[aria-label="Decision Strip Discovery Engine"]');
    await expect(strip).toBeVisible();

    // 3. Select a mood
    const emotionalBtn = strip.getByRole("button", { name: "Emotional" });
    await emotionalBtn.click();

    // 4. Select a runtime
    const timeBtn = strip.getByRole("button", { name: "Under 2h" });
    await timeBtn.click();

    // 5. Click Find
    const findBtn = strip.getByRole("button", { name: /Find Me Something/i });
    await findBtn.click();

    // 6. Assert recommendation card appears
    const liveRegion = strip.locator('[aria-live="polite"]');
    await expect(liveRegion).toBeVisible();
    await expect(liveRegion.getByText(/% Fit/i)).toBeVisible();

    await expect(liveRegion.getByRole("link", { name: /Where to watch/i })).toBeVisible();

    // 7. Click Another pick
    const anotherBtn = liveRegion.getByRole("button", { name: /Another pick/i });
    if (await anotherBtn.isVisible()) {
      await anotherBtn.click();
      await expect(liveRegion).toBeVisible();
    }
  });
});
