import fs from "node:fs/promises";
import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/management-scenario";

async function signInOnCurrentPage(page: Page) {
  await page.getByLabel("Username").fill("operator");
  await page.locator("#password").fill("secret");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Go to…" })).toBeVisible();
}

async function signInAsAdministrator(page: Page) {
  await page.goto("/");
  await signInOnCurrentPage(page);
}

test.describe("Application shell redesign", () => {
  test.beforeEach(async ({ page, scenario }, testInfo) => {
    const plugins = testInfo.title.includes("sidebar scroll control")
      ? ["federation", "shovel", "stream", "top", "tracing"]
      : undefined;
    await scenario({
      role: "administrator",
      statsMode: "detailed-rates",
      ...(plugins ? { plugins } : {}),
    });
    await page.route("**/api/connections?*", async (route) => {
      await route.fulfill({
        json: {
          items: [],
          filtered_count: 0,
          item_count: 0,
          page: 1,
          page_count: 0,
          page_size: 100,
          total_count: 0,
        },
      });
    });
  });

  test("desktop sidebar can collapse and expand from the top bar", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.startsWith("Mobile"), "Desktop-only sidebar behavior");
    await signInAsAdministrator(page);

    const sidebar = page.locator('[data-slot="sidebar"][data-side="left"]');
    const toggle = page.getByRole("button", { name: "Toggle navigation" });
    await expect(sidebar).toHaveAttribute("data-state", "expanded");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await toggle.click();
    await expect(sidebar).toHaveAttribute("data-state", "collapsed");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(sidebar).toHaveAttribute("data-state", "expanded");
    await expect(page.getByRole("button", { name: "Density" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Overview" })).toBeVisible();
    await expect(page.locator("html")).not.toHaveAttribute("data-density");
  });

  test("sidebar scroll control reveals extension destinations", async ({ page }) => {
    await signInAsAdministrator(page);

    const navigation = page.getByRole("navigation", { name: "Primary navigation" });
    await page.getByRole("button", { name: "More navigation" }).click();
    const federationLink = navigation.getByRole("link", { name: "Federation status" });
    await expect(federationLink).toBeInViewport();

    await federationLink.click();
    await expect(page).toHaveURL(/\/extensions\/federation\/status/);
    await expect(federationLink).toBeInViewport();
  });

  test("mobile sidebar scroll control follows the mounted drawer", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await signInAsAdministrator(page);
    await page.getByRole("button", { name: "Go to…" }).click();
    await page.getByPlaceholder("Search pages and actions…").fill("Federation status");
    await page.getByRole("option", { name: "Federation status" }).click();
    await page.getByRole("button", { name: "Toggle navigation" }).click();

    const navigation = page.getByRole("navigation", { name: "Primary navigation" });
    const federationLink = navigation.getByRole("link", { name: "Federation status" });
    const moreNavigation = navigation.getByRole("button", { name: "More navigation" });
    await expect(moreNavigation).toBeVisible();
    await moreNavigation.click();
    await expect(federationLink).toBeInViewport();
    const reviewOutputDir = process.env.RABBITLENS_REVIEW_DIR;
    if (reviewOutputDir) {
      await fs.mkdir(reviewOutputDir, { recursive: true });
      await page.screenshot({
        path: path.join(reviewOutputDir, "sidebar-mobile-extension.png"),
        animations: "disabled",
      });
    }
    const backToTop = navigation.getByRole("button", { name: "Back to top" });
    await expect(backToTop).toBeVisible();
    await backToTop.click();
    await expect(moreNavigation).toBeVisible();
  });

  test("navigation surface follows the selected color theme", async ({ page }) => {
    await signInAsAdministrator(page);
    const sidebar = page.locator('[data-slot="sidebar-inner"]');

    await page.getByRole("button", { name: "Theme" }).click();
    await page.getByRole("menuitemradio", { name: "Light" }).click();
    const lightRgb = await sidebar.evaluate((element) => {
      const values = getComputedStyle(element).backgroundColor.match(/\d+(?:\.\d+)?/g);
      return values?.slice(0, 3).map(Number) ?? null;
    });
    expect(lightRgb).not.toBeNull();
    expect(Math.min(...lightRgb!)).toBeGreaterThan(220);

    await page.getByRole("button", { name: "Theme" }).click();
    await page.getByRole("menuitemradio", { name: "Dark" }).click();
    const darkRgb = await sidebar.evaluate((element) => {
      const values = getComputedStyle(element).backgroundColor.match(/\d+(?:\.\d+)?/g);
      return values?.slice(0, 3).map(Number) ?? null;
    });
    expect(darkRgb).not.toBeNull();
    expect(Math.max(...darkRgb!)).toBeLessThan(40);
  });

  test("command navigation is keyboard accessible", async ({ page }) => {
    await signInAsAdministrator(page);

    await page.keyboard.press("ControlOrMeta+K");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByPlaceholder("Search pages and actions…").fill("Connections");
    await page.getByRole("option", { name: "Connections" }).click();

    await expect(page).toHaveURL(/\/connections/);
    await expect(page.getByRole("table", { name: "RabbitMQ connections" })).toBeVisible();
  });

  test("shell composition reuses Overview and Extensions queries", async ({ page }) => {
    const requestCounts = { overview: 0, extensions: 0 };
    page.on("request", (request) => {
      const pathname = new URL(request.url()).pathname;
      if (pathname === "/api/overview") requestCounts.overview += 1;
      if (pathname === "/api/extensions") requestCounts.extensions += 1;
    });

    await signInAsAdministrator(page);

    expect(requestCounts).toEqual({ overview: 1, extensions: 1 });
  });

  test("recovers the application shell after an extension request fails", async ({ page }) => {
    let failExtensionRequests = true;
    let failedAttempts = 0;
    let recoveryAttempts = 0;
    let releaseRecovery!: () => void;
    const recoveryGate = new Promise<void>((resolve) => {
      releaseRecovery = resolve;
    });

    await page.route("**/api/extensions", async (route) => {
      if (failExtensionRequests) {
        failedAttempts += 1;
        await route.abort("connectionfailed");
        return;
      }

      recoveryAttempts += 1;
      await recoveryGate;
      await route.fulfill({ json: [] });
    });
    await page.goto("/");
    await page.getByLabel("Username").fill("operator");
    await page.locator("#password").fill("secret");
    await page.getByRole("button", { name: "Sign in" }).click();

    const alert = page.getByRole("alert");
    const retry = alert.getByRole("button", { name: "Try again" });
    await expect(retry).toBeVisible({ timeout: 20_000 });
    expect(failedAttempts).toBeGreaterThan(0);
    expect(recoveryAttempts).toBe(0);

    failExtensionRequests = false;
    try {
      await retry.click();
      await expect.poll(() => recoveryAttempts).toBe(1);
      releaseRecovery();

      await expect(alert).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
      await expect(page.getByRole("region", { name: "Cluster health" })).toBeVisible();
    } finally {
      releaseRecovery();
    }
  });

  test("mobile drawer leaves the document overflow-free", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await signInAsAdministrator(page);

    await page.getByRole("button", { name: "Toggle navigation" }).click();
    const navigation = page.getByRole("navigation", { name: "Primary navigation" });
    await expect(navigation).toBeVisible();
    const closeNavigation = page.getByRole("button", { name: "Close navigation" });
    await expect(closeNavigation).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
    await closeNavigation.click();
    await expect(navigation).toBeHidden();
  });
});
