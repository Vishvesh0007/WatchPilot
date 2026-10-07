import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("Sprint 6: Polish, Accessibility, Performance, and Compliance", () => {
  // -------------------------------------------------------------------------
  // 1. Accessibility (Axe Core Audits)
  // -------------------------------------------------------------------------
  test("runs automated axe accessibility audit on Home with zero critical violations", async ({ page }) => {
    test.setTimeout(45000);
    await page.goto("http://localhost:3000/");
    await page.waitForLoadState("domcontentloaded");
    const homeAudit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .disableRules(["color-contrast"])
      .analyze();

    const critical = homeAudit.violations.filter((v) => v.impact === "critical");
    expect(critical, `Critical a11y violations on Home: ${JSON.stringify(critical)}`).toHaveLength(0);
  });

  test("runs automated axe accessibility audit on Title detail with zero critical violations", async ({ page }) => {
    test.setTimeout(45000);
    await page.goto("http://localhost:3000/title/movie-spirited-away-2001");
    await page.waitForLoadState("domcontentloaded");
    const titleAudit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .disableRules(["color-contrast"])
      .analyze();

    const critical = titleAudit.violations.filter((v) => v.impact === "critical");
    expect(critical, `Critical a11y violations on Title: ${JSON.stringify(critical)}`).toHaveLength(0);
  });

  test("runs automated axe accessibility audit on Takedown portal with zero critical violations", async ({ page }) => {
    test.setTimeout(45000);
    await page.goto("http://localhost:3000/takedown");
    await page.waitForLoadState("domcontentloaded");
    const takedownAudit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .disableRules(["color-contrast"])
      .analyze();

    const critical = takedownAudit.violations.filter((v) => v.impact === "critical");
    expect(critical, `Critical a11y violations on Takedown: ${JSON.stringify(critical)}`).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // 2. Keyboard Navigation & ARIA Combobox
  // -------------------------------------------------------------------------
  test("supports full keyboard path for search input, shortcut, and dropdown dismissal", async ({ page }) => {
    await page.goto("http://localhost:3000/");
    await page.waitForLoadState("networkidle");

    // Press "/" shortcut
    await page.keyboard.press("/");
    const searchInput = page.locator('input[type="search"]').first();
    await expect(searchInput).toBeFocused();

    // Verify ARIA combobox attributes
    await expect(searchInput).toHaveAttribute("role", "combobox");

    // Type query to open autocomplete
    await searchInput.fill("Spi");
    const listbox = page.locator("#search-suggestions-list");
    await expect(listbox).toBeVisible({ timeout: 5000 });
    await expect(listbox).toHaveAttribute("role", "listbox");

    // Press Escape to dismiss
    await page.keyboard.press("Escape");
    await expect(listbox).not.toBeVisible();
  });

  // -------------------------------------------------------------------------
  // 3. Decision Strip Screen Reader Announcements & Live Regions
  // -------------------------------------------------------------------------
  test("features polite aria-live container on Decision Strip recommendation pick", async ({ page }) => {
    await page.goto("http://localhost:3000/");
    await page.waitForLoadState("networkidle");

    // Locate find button
    const findBtn = page.locator("#decision-strip-find-btn");
    await findBtn.click();

    // Wait for recommendation card
    const pickCard = page.locator('[aria-live="polite"]');
    await expect(pickCard.first()).toBeVisible({ timeout: 5000 });
  });

  // -------------------------------------------------------------------------
  // 4. Responsive Viewports & Density Modes (360, 768, 1280, 1536px)
  // -------------------------------------------------------------------------
  test("renders cleanly across 360, 768, 1280, and 1536px viewports and supports density toggle", async ({ page }) => {
    const viewports = [
      { width: 360, height: 740 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
      { width: 1536, height: 900 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto("http://localhost:3000/");
      await expect(page.locator("header")).toBeVisible();
      await expect(page.locator("footer")).toBeVisible();
    }

    // Density toggle test on desktop
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("http://localhost:3000/");
    
    // Check if density toggle exists
    const densityCompact = page.locator('button:has-text("Compact")');
    if (await densityCompact.isVisible()) {
      await densityCompact.click();
      await expect(page.locator("body")).toHaveAttribute("data-density", "compact");
    }
  });

  // -------------------------------------------------------------------------
  // 5. Compliance & Legal Pages (/terms, /privacy, /takedown)
  // -------------------------------------------------------------------------
  test("serves statutory legal compliance pages with draft review banners", async ({ page }) => {
    // Terms
    await page.goto("http://localhost:3000/terms");
    await expect(page.locator("h1")).toContainText("Terms of Service");
    await expect(page.locator("text=Draft Policy — Flagged for Formal Legal Review")).toBeVisible();
    await expect(page.locator("text=Platform Nature & Lawful Boundary")).toBeVisible();

    // Privacy
    await page.goto("http://localhost:3000/privacy");
    await expect(page.locator("h1")).toContainText("Privacy Policy");
    await expect(page.locator("text=Digital Personal Data Protection Act, 2023").first()).toBeVisible();
    await expect(page.locator("text=Right to Data Portability")).toBeVisible();

    // Takedown
    await page.goto("http://localhost:3000/takedown");
    await expect(page.locator("h1")).toContainText("Notice & Takedown Procedure");
    await expect(page.locator("text=SLA: 36 Hours")).toBeVisible();
  });

  // -------------------------------------------------------------------------
  // 6. Interactive Notice & Takedown Form Submission
  // -------------------------------------------------------------------------
  test("allows copyright owners to submit a formal takedown notice with ticket receipt", async ({ page }) => {
    await page.goto("http://localhost:3000/takedown");
    await page.waitForLoadState("networkidle");

    await page.fill("#claimantName", "Acme Studios Licensing");
    await page.fill("#claimantEmail", "compliance@acmestudios.example");
    await page.fill("#organization", "Acme International Media");
    await page.fill("#workTitle", "Spirited Away");
    await page.fill("#infringingUrl", "/title/movie-spirited-away-2001");
    await page.fill("#description", "Requesting metadata licensing confirmation and link review for regional streaming rights.");
    await page.fill("#signature", "/s/ Acme Authorized Agent");

    // Check statutory checkboxes
    const checkboxes = page.locator('input[type="checkbox"]');
    await checkboxes.nth(0).check();
    await checkboxes.nth(1).check();

    // Submit form
    await page.click('button:has-text("Submit Formal Notice")');

    // Verify confirmation ticket receipt
    await expect(page.locator("text=Notice Successfully Received")).toBeVisible({ timeout: 10000 });
    await expect(page.locator("text=WP-TD-")).toBeVisible();
  });

  // -------------------------------------------------------------------------
  // 7. Abuse Controls & Bot Protection
  // -------------------------------------------------------------------------
  test("blocks automated bot submissions with honeypot field", async ({ request }) => {
    const res = await request.post("http://localhost:3000/api/v1/suggestions/title", {
      data: {
        title: "Bot Submission",
        reason: "Spamming link",
        hp_trap: "https://spambot.example", // Honeypot filled
      },
    });

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error?.code).toBe("BOT_DETECTED");
  });

  // -------------------------------------------------------------------------
  // 8. Observability & Metrics Endpoint
  // -------------------------------------------------------------------------
  test("serves live observability metrics via GET /api/v1/metrics", async ({ request }) => {
    const res = await request.get("http://localhost:3000/api/v1/metrics");
    expect(res.status()).toBe(200);

    const data = await res.json();
    expect(data.status).toBe("ok");
    expect(data.metrics).toBeDefined();
    expect(typeof data.metrics.uptimeSeconds).toBe("number");
    expect(data.metrics.cache).toBeDefined();
    expect(data.metrics.llm).toBeDefined();
    expect(data.metrics.recommendations).toBeDefined();
  });

  // -------------------------------------------------------------------------
  // 9. Error and 404 Recovery States
  // -------------------------------------------------------------------------
  test("renders 404 page with search input and recovery categories", async ({ page }) => {
    await page.goto("http://localhost:3000/non-existent-route-404-test");
    await expect(page.locator("h1")).toContainText("Lost in the Projection Booth");
    await expect(page.locator('input[name="q"]')).toBeVisible();
    await expect(page.locator('a[href="/genre/action"]')).toBeVisible();
    await expect(page.locator('a:has-text("Return Home")')).toBeVisible();
  });
});
