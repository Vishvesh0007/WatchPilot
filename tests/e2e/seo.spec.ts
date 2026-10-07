import { test, expect } from "@playwright/test";

test.describe("Sprint 5: SEO, Metadata, JSON-LD, Sitemaps, and Quality Gates", () => {
  test("serves valid robots.txt with disallow directives and sitemap reference", async ({
    request,
  }) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    const body = await res.text();

    expect(body).toMatch(/user-agent:\s*\*/i);
    expect(body).toContain("Disallow: /admin/");
    expect(body).toContain("Disallow: /api/");
    expect(body).toContain("Sitemap:");
    expect(body).toContain("/sitemap.xml");
  });

  test("serves sitemap.xml with catalog URLs and taxonomy feeds", async ({
    request,
  }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(200);
    const body = await res.text();

    expect(body).toContain("<urlset");
    expect(body).toContain("<loc>");
    expect(body).toContain("/title/");
    expect(body).toContain("/genre/");
    expect(body).toContain("/mood/");
  });

  test("renders canonical link, JSON-LD Movie schema, and Breadcrumbs on title page", async ({
    page,
  }) => {
    await page.goto("/title/movie-spirited-away-2001");
    await expect(page).toHaveTitle(/Spirited Away/);

    // 1. Verify canonical URL
    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveAttribute("href", /title\/movie-spirited-away-2001$/);

    // 2. Verify Breadcrumbs navigation
    const breadcrumbNav = page.locator('nav[aria-label="Breadcrumb"]');
    await expect(breadcrumbNav).toBeVisible();
    await expect(breadcrumbNav.getByText("Home")).toBeVisible();
    await expect(breadcrumbNav.getByText("Spirited Away")).toBeVisible();

    // 3. Verify JSON-LD script
    const jsonLdScripts = page.locator('script[type="application/ld+json"]');
    const count = await jsonLdScripts.count();
    expect(count).toBeGreaterThan(0);

    let foundMovieSchema = false;
    for (let i = 0; i < count; i++) {
      const content = await jsonLdScripts.nth(i).textContent();
      if (content && content.includes('"@type":"Movie"')) {
        foundMovieSchema = true;
        expect(content).toContain('"name":"Spirited Away"');
        break;
      }
    }
    expect(foundMovieSchema).toBe(true);
  });

  test("renders Breadcrumbs, ItemList JSON-LD, and Related Genres on genre discovery page", async ({
    page,
  }) => {
    await page.goto("/genre/animation");
    await expect(page.locator("h1")).toContainText(/Animation/i);

    // 1. Verify Breadcrumbs
    const breadcrumbNav = page.locator('nav[aria-label="Breadcrumb"]');
    await expect(breadcrumbNav).toBeVisible();
    await expect(breadcrumbNav.getByText("Genres")).toBeVisible();

    // 2. Verify canonical tag
    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveAttribute("href", /genre\/animation$/);

    // 3. Verify Related Genres rail
    const relatedSection = page.locator('section[aria-label="Explore Related Genres"]');
    await expect(relatedSection).toBeVisible();

    // Capture visual artifacts
    await page.screenshot({
      path: "C:/Users/lenovo/.gemini/antigravity-ide/brain/a7a31455-1284-4c24-acfa-f8188f2d80d4/sprint5_genre_desktop_dark_1280.png",
    });

    // Light mode screenshot
    await page.evaluate(() => {
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("light");
      document.documentElement.setAttribute("data-theme", "light");
    });
    await page.waitForTimeout(300);
    await page.screenshot({
      path: "C:/Users/lenovo/.gemini/antigravity-ide/brain/a7a31455-1284-4c24-acfa-f8188f2d80d4/sprint5_genre_desktop_light_1280.png",
    });
  });

  test("renders dedicated Mood discovery page and Similar titles page", async ({
    page,
  }) => {
    // 1. Mood page
    await page.goto("/mood/mind-bending");
    await expect(page.locator("h1")).toContainText(/Mind Bending/i);
    await expect(page.locator('nav[aria-label="Breadcrumb"]')).toBeVisible();

    // 2. Similar titles page
    await page.goto("/title/movie-spirited-away-2001/similar");
    await expect(page.locator("h1")).toContainText(/Like Spirited Away/i);
    await expect(page.locator('nav[aria-label="Breadcrumb"]')).toBeVisible();
  });

  test("renders Curated List landing page with indexable metadata", async ({
    page,
  }) => {
    await page.goto("/list/best-anime-movies");
    await expect(page.locator("h1")).toContainText(/Best Anime Movies/i);

    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveAttribute("href", /list\/best-anime-movies$/);

    // Assert robots tag is indexable
    const robots = page.locator('meta[name="robots"]');
    if ((await robots.count()) > 0) {
      await expect(robots).not.toHaveAttribute("content", /noindex/i);
    }
  });

  test("admin panel blocks publishing thin landing pages under the quality gate", async ({
    page,
  }) => {
    // 1. Sign in as Admin
    await page.goto("/login");
    await page.locator("#email").fill("admin@watchpilot.example");
    await page.locator("#role").selectOption("ADMIN");
    await page.getByRole("button", { name: /Continue/i }).click();
    await page.waitForURL("/admin");

    // 2. Navigate to Admin Landing Pages
    await page.goto("/admin/landing-pages");
    await expect(page.getByText("Landing Pages & Quality Gate Control")).toBeVisible({ timeout: 10000 });

    await expect(page.locator("table")).toBeVisible({ timeout: 5000 });

    // Screenshot: Admin Landing Pages Dashboard
    await page.screenshot({
      path: "C:/Users/lenovo/.gemini/antigravity-ide/brain/a7a31455-1284-4c24-acfa-f8188f2d80d4/sprint5_admin_landing_pages.png",
    });

    // 3. Open Create Modal
    await page.locator("#admin-create-landing-btn").click();
    await expect(page.getByText("Create Landing Page")).toBeVisible();

    // 4. Fill form with THIN content (< 8 titles) and try to publish
    await page.locator("#create-title").fill("Thin Test Collection");
    await page.locator("#create-slug").fill("thin-test-collection");
    await page
      .locator("#create-intro")
      .fill("Short intro that is too brief to meet the 50 char threshold.");
    await page.locator("#create-items").fill("3"); // only 3 titles!
    await page.locator("#create-published-checkbox").check(); // Try to publish immediately!

    await page.locator("#admin-submit-landing-btn").click();

    // 5. Verify Quality Gate Rejection
    const errorBanner = page.locator("#admin-quality-gate-error");
    await expect(errorBanner).toBeVisible({ timeout: 5000 });
    await expect(errorBanner).toContainText(/Thin content|Cannot publish thin landing page/i);

    // Screenshot: Quality Gate Rejection Banner
    await page.screenshot({
      path: "C:/Users/lenovo/.gemini/antigravity-ide/brain/a7a31455-1284-4c24-acfa-f8188f2d80d4/sprint5_admin_quality_gate_rejection.png",
    });
  });

  test("verifies responsive viewports at 360, 768, and 1280px for SEO landing pages", async ({
    page,
  }) => {
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/genre/animation");
      await page.waitForLoadState("domcontentloaded");

      await expect(page.locator('nav[aria-label="Breadcrumb"]')).toBeVisible();
      await expect(page.locator("h1")).toBeVisible();

      if (width === 768) {
        await page.screenshot({
          path: "C:/Users/lenovo/.gemini/antigravity-ide/brain/a7a31455-1284-4c24-acfa-f8188f2d80d4/sprint5_genre_tablet_768.png",
        });
      }
      if (width === 360) {
        await page.screenshot({
          path: "C:/Users/lenovo/.gemini/antigravity-ide/brain/a7a31455-1284-4c24-acfa-f8188f2d80d4/sprint5_genre_mobile_360.png",
        });
      }
    }
  });
});
