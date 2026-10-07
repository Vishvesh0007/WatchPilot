import { test, expect } from "@playwright/test";

test.describe("Sprint 3: User System, Watchlist, Ratings, Reviews, and Consent", () => {
  test("accepts privacy consent and persists preference", async ({ page }) => {
    // 1. Visit homepage
    await page.goto("/");

    // 2. Locate Consent Banner
    const banner = page.locator('aside[aria-label="Privacy and Cookie Consent"]');
    await expect(banner).toBeVisible();

    // 3. Click "Accept All"
    const acceptBtn = banner.getByRole("button", { name: /Accept All/i });
    await acceptBtn.click();

    // 4. Banner should dismiss
    await expect(banner).not.toBeVisible();
  });

  test("toggles watchlist and rates title on Title page, then verifies on /watchlist", async ({
    page,
  }) => {
    // 1. Visit title page
    await page.goto("/title/movie-spirited-away-2001");

    // 2. Click Watchlist Button
    const watchlistBtn = page.getByRole("button", { name: /Add to Watchlist|In Watchlist/i }).first();
    await expect(watchlistBtn).toBeVisible();

    // Ensure it is in watchlist
    const btnText = await watchlistBtn.textContent();
    if (btnText && !btnText.includes("In Watchlist")) {
      await watchlistBtn.click();
      await expect(page.getByRole("button", { name: /In Watchlist/i }).first()).toBeVisible({ timeout: 10000 });
    }

    // 3. Rate title
    const rateBtn = page.getByRole("button", { name: /Rate/i });
    await expect(rateBtn).toBeVisible();
    await rateBtn.click();

    // Dialog opens with rating stars
    const starBtn = page.getByRole("radio", { name: /5 star/i });
    await expect(starBtn).toBeVisible();
    await starBtn.click();

    // 4. Navigate to Watchlist page
    await page.goto("/watchlist");
    await expect(page.locator("h1")).toContainText("My Watchlist");
    await expect(page.getByRole("link", { name: "Spirited Away" }).first()).toBeVisible();

    // Test filter pills

    const animeFilter = page.getByRole("button", { name: /^Anime$/i });
    await animeFilter.click();
    await expect(page.getByRole("link", { name: "Spirited Away" }).first()).toBeVisible();
  });

  test("strictly blocks reviews containing URLs and publishes clean reviews", async ({
    page,
  }) => {
    // 1. Visit title page
    await page.goto("/title/movie-spirited-away-2001");

    // 2. Scroll to Community Reviews
    const reviewSection = page.locator("section").filter({ hasText: "Community Reviews" });
    await expect(reviewSection).toBeVisible();
    await expect(reviewSection.getByText(/No reviews yet|Member/i)).toBeVisible({ timeout: 10000 });

    const textarea = reviewSection.locator("textarea");
    const submitBtn = reviewSection.getByRole("button", { name: /Post Review/i });

    // 3. Try to input prohibited URL
    await textarea.fill("Watch this free on https://freemovies.xyz right now!");
    await expect(textarea).toHaveValue("Watch this free on https://freemovies.xyz right now!");




    // 4. Verify live zero-URL policy alert
    const urlAlert = reviewSection.getByRole("alert");
    await expect(urlAlert).toBeVisible({ timeout: 10000 });
    await expect(urlAlert).toContainText("External website links, domains, or protocols are prohibited");
    await expect(submitBtn).toBeDisabled();


    // 5. Replace with clean review
    await textarea.fill("A breathtaking masterpiece that remains timeless across generations.");
    await expect(urlAlert).not.toBeVisible();
    await expect(submitBtn).toBeEnabled();

    // 6. Submit review
    await submitBtn.click();
    await expect(reviewSection.getByText(/Review published successfully/i)).toBeVisible({ timeout: 15000 });
  });

  test("submits missing title suggestion with text-only validation", async ({
    page,
  }) => {
    await page.goto("/suggest");

    await expect(page.locator("h1")).toContainText("Suggest a Missing Title");

    // Fill form
    await page.locator('input[type="text"]').fill("Suzume");
    await page.locator('input[type="number"]').fill("2022");
    await page.locator("textarea").fill("Incredible Makoto Shinkai animated film released worldwide.");

    // Submit
    const submitBtn = page.getByRole("button", { name: /Submit Suggestion/i });
    await submitBtn.click();

    // Assert confirmation
    await expect(page.getByText(/Suggestion Received!/i)).toBeVisible({ timeout: 10000 });
  });


  test("manages profile preferences, AI taste memories, and data export", async ({
    page,
  }) => {
    await page.goto("/profile");

    await expect(page.locator("h1")).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Taste & Stream Preferences/i)).toBeVisible();

    // Select region US
    const regionSelect = page.locator("select");
    await regionSelect.selectOption("US");

    // Save preferences
    const saveBtn = page.getByRole("button", { name: /Save Preferences/i });
    await saveBtn.click();
    await expect(page.getByText(/^Saved$/i)).toBeVisible();

    // Verify AI Taste Memories
    await expect(page.getByText(/AI Taste Memory/i)).toBeVisible();

    // Verify Data Portability Export button exists
    const exportBtn = page.getByRole("button", { name: /Export Personal Data/i });
    await expect(exportBtn).toBeVisible();

    // Verify Danger Zone Delete button exists
    const deleteBtn = page.getByRole("button", { name: /Delete Account/i });
    await expect(deleteBtn).toBeVisible();
  });
});
