import { test, expect } from "@playwright/test";

test.describe("Sprint 2: Title Detail & Legal Availability Flow", () => {
  test("renders cinematic title page, plays trailer modal, and switches region in availability table", async ({
    page,
  }) => {
    // 1. Visit title page
    await page.goto("/title/movie-spirited-away-2001");

    // 2. Assert hero section & metadata
    const heroTitle = page.locator("h1");
    await expect(heroTitle).toContainText("Spirited Away");
    await expect(page.getByText("2h 5m")).toBeVisible();
    await expect(page.getByText("Country: JP")).toBeVisible();

    // 3. Action bar
    const whereToWatchBtn = page.getByRole("button", { name: /Where to watch/i });
    const trailerBtn = page.getByRole("button", { name: /Watch Trailer/i });
    await expect(whereToWatchBtn).toBeVisible();
    await expect(trailerBtn).toBeVisible();

    // 4. Test trailer modal lazy-loading
    await trailerBtn.click();
    const trailerDialog = page.locator('div[role="dialog"]');
    await expect(trailerDialog).toBeVisible();
    const iframe = trailerDialog.locator("iframe");
    await expect(iframe).toHaveAttribute("src", /youtube-nocookie\.com/);

    // Close trailer modal
    const closeBtn = trailerDialog.getByRole("button", { name: /Close trailer/i });
    await closeBtn.click();
    await expect(trailerDialog).not.toBeVisible();

    // 5. Test Availability Table
    const availSection = page.locator("#where-to-watch");
    await expect(availSection).toBeVisible();
    await expect(availSection.getByText(/Where to Watch/i)).toBeVisible();

    // Change region dropdown
    const regionSelect = availSection.locator("select");
    await expect(regionSelect).toBeVisible();
    await regionSelect.selectOption("US");

    // 6. Test story & cast sections
    await expect(page.getByText(/Story & Synopsis/i)).toBeVisible();
    await expect(page.getByText(/Cast & Key Creators/i)).toBeVisible();

    // 7. Right rail ratings summary
    await expect(page.getByText(/Community Rating/i)).toBeVisible();
    await expect(page.getByText(/Lawful Guarantee/i)).toBeVisible();
  });
});

test.describe("Sprint 2: Admin-Lite Allowlist Security & CMS", () => {
  test("rejects unauthorized streaming link and accepts approved provider domain", async ({
    page,
  }) => {
    // 0. Sign in as Admin
    await page.goto("/login");
    await page.locator("#email").fill("admin@watchpilot.example");
    await page.locator("#role").selectOption("ADMIN");
    await page.getByRole("button", { name: /Continue/i }).click();
    await page.waitForURL("/admin");

    // 1. Navigate to admin where-to-watch editor
    await page.goto("/admin/titles/movie-spirited-away-2001/availability");

    // 2. Verify page loads
    await expect(page.getByText(/Where to Watch: Spirited Away/i)).toBeVisible();

    // 3. Attempt to add an unauthorized / non-allowlisted domain
    const urlInput = page.getByPlaceholder(/https:\/\/www\.netflix\.com\/title/i);
    await urlInput.fill("https://pirate-streaming-site.com/movie/spirited-away");

    const submitBtn = page.getByRole("button", { name: /Verify & Add Link/i });
    await submitBtn.click();

    // 4. Assert error alert banner appears with security rejection
    const errorAlert = page.getByRole("alert").filter({ hasText: "Watch Link Validation" });
    await expect(errorAlert).toBeVisible();
    await expect(errorAlert).toContainText(/Security Check Rejected/i);

    // 5. Now submit an authorized legal domain
    await urlInput.fill("https://www.netflix.com/title/60023642");
    await submitBtn.click();

    // 6. Assert success banner appears
    const successAlert = page.getByRole("status").filter({ hasText: "Verified & saved" });
    await expect(successAlert).toBeVisible();
    await expect(successAlert).toContainText(/Verified & saved/i);

    // 7. Verify audit log entry
    await page.goto("/admin/audit-log");
    await expect(page.getByText(/Staff Action & Security Audit Log/i)).toBeVisible();
    await expect(page.locator("td").getByText("AVAILABILITY_CREATE").first()).toBeVisible();
  });
});
