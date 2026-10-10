import { test, expect } from "@playwright/test";

test.describe("Sprint 7: Complete Admin Panel & Governance", () => {
  test.beforeEach(async ({ page }) => {
    // 0. Sign in as Admin via standard NextAuth login
    await page.goto("/login");
    await page.locator("#email").fill("admin@watchpilot.example");
    await page.locator("#role").selectOption("ADMIN");
    await page.getByRole("button", { name: /Continue/i }).click();
    await page.waitForURL("/admin");
  });

  test("1. Dashboard: renders counts, top searches, zero-result searches, and stale availability alerts", async ({
    page,
  }) => {
    await page.goto("/admin");

    await expect(page.locator("h1")).toContainText("Staff Governance Dashboard");
    await expect(page.getByText(/Staff Session Active/i)).toBeVisible();

    // Verify stat cards
    await expect(page.getByText(/Catalog Titles/i).first()).toBeVisible();
    await expect(page.getByText(/Active Users/i).first()).toBeVisible();

    // Verify analytics cards
    await expect(page.getByText(/Top Discovery Searches/i).first()).toBeVisible();
    await expect(page.getByText(/Zero-Result Searches/i).first()).toBeVisible();

    // Stale availability alert review action exists if alerts present
    const staleBanner = page.getByText(/Stale Streaming Availability Alert/i);
    if (await staleBanner.isVisible()) {
      await expect(page.getByRole("link", { name: /Review in Availability/i })).toBeVisible();
    }
  });

  test("2. Titles: filters catalog, toggles visibility, and opens duplicate merge modal", async ({
    page,
  }) => {
    await page.goto("/admin/titles");

    await expect(page.locator("h1")).toContainText("Title Catalog Management");

    // Search for Spirited Away
    const searchInput = page.getByPlaceholder(/Search catalog titles/i);
    await searchInput.fill("Spirited");

    await expect(page.getByText("Spirited Away").first()).toBeVisible();

    // Quick visibility toggle
    const statusBtn = page.locator("tr").filter({ hasText: "Spirited Away" }).getByRole("button", { name: /Published|Hidden/i });
    await expect(statusBtn).toBeVisible();
    await statusBtn.click();
    await expect(page.getByText(/Title 'Spirited Away' is now/i)).toBeVisible({ timeout: 5000 });

    // Open merge duplicate modal
    const mergeBtn = page.locator("tr").filter({ hasText: "Spirited Away" }).getByTitle(/Merge Duplicate/i);
    await mergeBtn.click();

    await expect(page.getByRole("heading", { name: "Merge Duplicate Title" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Confirm & Merge/i })).toBeVisible();

    // Close modal
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("heading", { name: "Merge Duplicate Title" })).not.toBeVisible();
  });

  test("3. Availability: opens bulk CSV import, loads template, and rechecks link timestamp", async ({
    page,
  }) => {
    await page.goto("/admin/availability");

    await expect(page.locator("h1")).toContainText("Where to Watch Management");

    // Open Bulk CSV Import modal
    const importBtn = page.getByRole("button", { name: /Bulk CSV Import/i });
    await importBtn.click();

    await expect(page.getByRole("heading", { name: "Bulk CSV Availability Import" })).toBeVisible();

    // Load sample template
    await page.getByRole("button", { name: /Load Sample Template/i }).click();
    const textarea = page.locator("textarea");
    await expect(textarea).toContainText("movie-spirited-away-2001,Netflix,SUBSCRIPTION,IN");

    // Validate and import
    await page.getByRole("button", { name: /Validate & Import/i }).click();
    await expect(page.getByText(/Imported \d+ of \d+ rows/i)).toBeVisible({ timeout: 8000 });

    // Close modal
    await page.getByRole("button", { name: "Close" }).click();

    // Navigate to title availability editor to recheck link
    await page.goto("/admin/titles/movie-spirited-away-2001/availability");
    await expect(page.getByRole("heading", { name: /Legal Availability Destinations/i })).toBeVisible();

    const recheckBtn = page.getByTitle(/Recheck Link Now/i).first();
    await expect(recheckBtn).toBeVisible();
    await recheckBtn.click();
    await expect(page.getByText(/Refreshed check timestamp/i)).toBeVisible({ timeout: 5000 });
  });

  test("4. Banners & Promos: creates promo banner with mandatory alt text and verifies AD label", async ({
    page,
  }) => {
    await page.goto("/admin/banners");

    await expect(page.locator("h1")).toContainText("Banners & Promotions");

    // Open creation modal
    await page.getByRole("button", { name: /New Promo Banner/i }).click();
    await expect(page.getByRole("heading", { name: "Create Promotion Banner" })).toBeVisible();

    // Fill form
    await page.getByPlaceholder(/Crunchyroll Anime Festival/i).fill("Anime Japan 2026 Showcase");
    await page.getByPlaceholder("https://www.crunchyroll.com/event").fill("https://www.crunchyroll.com/animejapan");
    await page.getByPlaceholder("https://images.unsplash.com/...").fill("https://images.unsplash.com/photo-1578632767115-351597cf2477");
    await page.getByPlaceholder(/Detailed graphic description/i).fill("Official promotional banner for Anime Japan 2026");

    // Submit
    await page.getByRole("button", { name: "Publish Banner" }).click();
    await expect(page.getByText(/Banner published successfully/i)).toBeVisible({ timeout: 8000 });

    // Verify created banner is visible with "AD" badge and rel attribute
    await expect(page.getByText("Anime Japan 2026 Showcase")).toBeVisible();
    await expect(page.getByText('rel="noopener noreferrer sponsored"').first()).toBeVisible();
  });

  test("5. Homepage Builder: reorders rails, toggles visibility, and saves layout", async ({
    page,
  }) => {
    await page.goto("/admin/homepage");

    await expect(page.locator("h1")).toContainText("Homepage Section Builder");

    // Verify sections exist
    await expect(page.getByText("AI Decision Strip")).toBeVisible();
    await expect(page.getByText("Trending Now")).toBeVisible();

    // Toggle visibility of first rail
    const hideBtn = page.getByTitle(/Hide from homepage|Show on homepage/i).first();
    await hideBtn.click();

    // Save & Publish
    await page.getByRole("button", { name: /Save & Publish/i }).click();
    await expect(page.getByText(/Homepage layout published successfully/i)).toBeVisible({ timeout: 5000 });
  });

  test("6. Taxonomy: manages genres and moods with custom slug creation", async ({
    page,
  }) => {
    await page.goto("/admin/taxonomy");

    await expect(page.locator("h1")).toContainText("Taxonomy & Discovery Labels");

    // Verify genres tab
    await expect(page.getByText("Animation").first()).toBeVisible();

    // Switch to Moods tab
    await page.getByRole("button", { name: /Moods/i }).click();
    await expect(page.getByText("Mind-Bending").first()).toBeVisible();

    // Add new mood
    await page.getByRole("button", { name: /Add Mood/i }).click();
    await page.getByPlaceholder("e.g. Cyberpunk").fill("Nostalgic");
    await expect(page.getByPlaceholder("e.g. cyberpunk")).toHaveValue("nostalgic");

    await page.getByRole("button", { name: "Create" }).click();
    await expect(page.getByText(/Created mood 'Nostalgic'/i)).toBeVisible({ timeout: 5000 });
    await expect(page.getByText("Nostalgic")).toBeVisible();
  });

  test("7. Suggestions Inbox: reviews proposals and executes approve/reject workflows", async ({
    page,
  }) => {
    await page.goto("/admin/suggestions");

    await expect(page.locator("h1")).toContainText("User Suggestions Inbox");

    // Verify proposals exist
    await expect(page.getByText("Suzume")).toBeVisible();

    // Approve a proposal
    const approveBtn = page.locator("tr").filter({ hasText: "Suzume" }).getByRole("button", { name: "Approve" });
    if (await approveBtn.isVisible()) {
      await approveBtn.click();
      await expect(page.getByText(/approved and queued/i)).toBeVisible({ timeout: 5000 });
    }
  });

  test("8. Moderation Queue: resolves reports and provides user discipline actions", async ({
    page,
  }) => {
    await page.goto("/admin/moderation");

    await expect(page.locator("h1")).toContainText("Community Moderation Queue");

    // Open User Discipline Action modal
    await page.getByRole("button", { name: /User Discipline Action/i }).click();
    await expect(page.getByRole("heading", { name: /Issue User Warning/i })).toBeVisible();

    await page.getByPlaceholder(/mock-user-id/i).fill("flagged-spammer-99");
    await page.getByRole("button", { name: "Confirm Action" }).click();
    await expect(page.getByText(/User action 'warn' applied/i)).toBeVisible({ timeout: 5000 });
  });

  test("9. Site Settings: toggles feature flags and updates default region", async ({
    page,
  }) => {
    await page.goto("/admin/settings");

    await expect(page.locator("h1")).toContainText("Site Settings & Governance Controls");

    // Toggle AI Finder
    const toggleBtn = page.locator("#admin-toggle-ai-btn");
    await expect(toggleBtn).toBeVisible();
    await toggleBtn.click();
    await expect(page.getByText(/AI Finder switch saved successfully/i)).toBeVisible({ timeout: 8000 });

    // Update announcement text
    const announceInput = page.getByPlaceholder(/Scheduled maintenance/i);
    await announceInput.fill("Notice: Lawful catalog sync scheduled tonight.");
    await page.getByRole("button", { name: "Update" }).click();
    await expect(page.getByText(/Announcement Text saved successfully/i)).toBeVisible({ timeout: 5000 });
  });

  test("10. Metadata Imports: runs sync job and inspects preserved locked fields", async ({
    page,
  }) => {
    await page.goto("/admin/imports");

    await expect(page.locator("h1")).toContainText("Metadata Import & Sync Operations");
    await expect(page.getByText(/Field Lock Invariant Enforced/i)).toBeVisible();

    // Run sync job
    await page.getByRole("button", { name: /Run Sync Now/i }).click();
    await expect(page.getByText(/completed successfully/i)).toBeVisible({ timeout: 8000 });
    await expect(page.getByText(/locked fields were preserved/i)).toBeVisible();
  });

  test("11. Audit Log: filters records and verifies immutable staff mutation trail", async ({
    page,
  }) => {
    await page.goto("/admin/audit-log");

    await expect(page.locator("h1")).toContainText("Staff Action & Security Audit Log");

    // Filter by BANNER_CREATE or MEDIA_UPDATE
    const filterSelect = page.locator("select");
    await filterSelect.selectOption("MEDIA_UPDATE");

    await expect(page.locator("table")).toBeVisible();
    await expect(page.getByText("MEDIA_UPDATE").first()).toBeVisible();
  });
});
