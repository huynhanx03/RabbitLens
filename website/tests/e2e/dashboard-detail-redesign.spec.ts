import fs from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/management-scenario";

const channel = {
  name: "client -> rabbit (1)",
  node: "rabbit@localhost",
  connection_details: { name: "client -> rabbit", peer_host: "127.0.0.1", peer_port: 55000 },
  user: "operator",
  vhost: "/",
  number: 1,
  state: "running",
  transactional: false,
  confirm: true,
  consumer_count: 2,
  messages_unacknowledged: 3,
  messages_unconfirmed: 0,
  messages_uncommitted: 0,
  prefetch_count: 100,
  global_prefetch_count: 0,
  message_stats: {
    publish_details: { rate: 4.2 },
    deliver_get_details: { rate: 3.8 },
    ack_details: { rate: 3.5 },
  },
};

async function signIn(page: Page) {
  await page.goto("/");
  await page.getByLabel("Username").fill("operator");
  await page.locator("#password").fill("secret");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("region", { name: "Cluster health" })).toBeVisible();
}

test.describe("Dashboard and detail archetypes", () => {
  test.beforeEach(async ({ page, scenario }) => {
    await scenario({ role: "administrator", statsMode: "detailed-rates" });
    await page.route("**/api/channels?*", (route) =>
      route.fulfill({
        json: {
          items: [channel],
          filtered_count: 1,
          item_count: 1,
          page: 1,
          page_count: 1,
          page_size: 100,
          total_count: 1,
        },
      }),
    );
    await page.route("**/api/channels/**", (route) => route.fulfill({ json: channel }));
  });

  test("Overview presents operational hierarchy without accessibility violations", async ({
    page,
  }) => {
    await signIn(page);
    const clusterHealth = page.getByRole("region", { name: "Cluster health" });
    await expect(clusterHealth).toBeVisible();
    await expect(page.getByRole("region", { name: "Object totals" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Ready messages" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Publish" })).toContainText("4.2 msg/s");
    await expect(clusterHealth.locator('[data-variant="success"]')).toHaveText(/Operational/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const accessibility = await new AxeBuilder({ page }).analyze();
    expect(accessibility.violations).toEqual([]);

    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await expect
        .poll(
          () =>
            page.evaluate(
              () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
            ),
          { timeout: 1000 },
        )
        .toBe(true);
    }
  });

  test("Channels list reaches a responsive typed detail page", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);
    await page.getByRole("button", { name: "Toggle navigation" }).click();
    await page.getByRole("link", { name: "Channels", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Channels", level: 1 })).toBeVisible();
    await expect(page.getByText("AMQP channels and their current message activity.")).toBeVisible();
    await expect(page.getByRole("table", { name: "RabbitMQ channels" })).toBeVisible();
    const tableViewport = page.getByRole("region", {
      name: "Scrollable table: RabbitMQ channels",
    });
    await expect(tableViewport).toHaveAttribute("tabindex", "0");
    const initialTableSize = await tableViewport.evaluate((element) => ({
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    }));
    expect(initialTableSize.scrollWidth).toBeGreaterThan(initialTableSize.clientWidth);
    const reviewOutputDir = process.env.RABBITLENS_REVIEW_DIR;
    if (reviewOutputDir) {
      await fs.mkdir(reviewOutputDir, { recursive: true });
      await page.screenshot({
        path: path.join(reviewOutputDir, "channels-mobile-start.png"),
        fullPage: true,
      });
    }
    await tableViewport.evaluate((element) => {
      element.scrollLeft = element.scrollWidth;
    });
    expect(await tableViewport.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    if (reviewOutputDir) {
      await page.screenshot({
        path: path.join(reviewOutputDir, "channels-mobile-scrolled.png"),
        fullPage: true,
      });
    }
    const prefetchHeader = page.getByRole("columnheader", { name: "Prefetch" });
    const [viewportBounds, headerBounds] = await Promise.all([
      tableViewport.boundingBox(),
      prefetchHeader.boundingBox(),
    ]);
    expect(viewportBounds).not.toBeNull();
    expect(headerBounds).not.toBeNull();
    expect(headerBounds!.x).toBeGreaterThanOrEqual(viewportBounds!.x);
    expect(headerBounds!.x + headerBounds!.width).toBeLessThanOrEqual(
      viewportBounds!.x + viewportBounds!.width,
    );
    await page.getByRole("link", { name: `Open details for ${channel.name}` }).click();
    await expect(page.getByRole("heading", { name: channel.name })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("region", { name: "Properties" })).toBeVisible();
    await page.setViewportSize({ width: 360, height: 800 });
    for (const metricName of ["Consumers", "Unacknowledged", "Prefetch"]) {
      const metric = page.getByRole("region", { name: metricName });
      const cardBounds = await metric.boundingBox();
      const iconBounds = await metric.locator(".rl-icon-tile").boundingBox();
      expect(cardBounds).not.toBeNull();
      expect(iconBounds).not.toBeNull();
      expect(iconBounds!.width).toBe(40);
      expect(iconBounds!.x + iconBounds!.width).toBeLessThanOrEqual(
        cardBounds!.x + cardBounds!.width - 12,
      );
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
  });

  test("Channel metrics avoid duplicate rates and keep icons inside their cards", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 960 });
    await signIn(page);
    await page.getByRole("link", { name: "Channels", exact: true }).click();
    await page.getByRole("link", { name: `Open details for ${channel.name}` }).click();

    await expect(page.getByRole("region", { name: "Publish rate" })).toHaveCount(1);
    const unacknowledgedMetric = page.getByRole("region", { name: "Unacknowledged" });
    const metricCardBounds = await unacknowledgedMetric.boundingBox();
    const metricIconBounds = await unacknowledgedMetric.locator(".rl-icon-tile").boundingBox();
    expect(metricCardBounds).not.toBeNull();
    expect(metricIconBounds).not.toBeNull();
    expect(metricIconBounds!.width).toBe(40);
    expect(metricIconBounds!.x + metricIconBounds!.width).toBeLessThanOrEqual(
      metricCardBounds!.x + metricCardBounds!.width - 12,
    );
  });
});
