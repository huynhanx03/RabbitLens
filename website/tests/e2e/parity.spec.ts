import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect } from "@playwright/test";
import { test } from "./fixtures/management-scenario";

type ParityEntry = {
  sourceKey: string;
  rabbitLensRoute: string;
  status: "covered" | "excluded";
};

const dirname = path.dirname(fileURLToPath(import.meta.url));
const manifestPath = path.join(dirname, "../../tests/parity/legacy-management-ui.json");
const reviewOutputDir = process.env.RABBITLENS_REVIEW_DIR;
const reviewBaseline = process.env.RABBITLENS_REVIEW_BASELINE === "true";

function paginated(items: unknown[] = []) {
  return {
    items,
    filtered_count: items.length,
    item_count: items.length,
    page: 1,
    page_count: items.length ? 1 : 0,
    page_size: 100,
    total_count: items.length,
  };
}

function apiFixture(pathname: string): unknown {
  const connection = {
    name: "127.0.0.1:5672 -> 192.168.1.10:42356",
    node: "rabbit@localhost",
    vhost: "demo",
    user: "operator",
    protocol: "AMQP 0-9-1",
    state: "running",
    ssl: true,
    peer_host: "192.168.1.10",
    peer_port: 42356,
    host: "127.0.0.1",
    port: 5672,
    channels: 3,
  };
  const channel = {
    name: "127.0.0.1:5672 -> 192.168.1.10:42356 (1)",
    node: "rabbit@localhost",
    connection_details: { name: connection.name, peer_host: "192.168.1.10", peer_port: 42356 },
    user: "operator",
    vhost: "demo",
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
  const queue = {
    name: "orders",
    vhost: "demo",
    type: "quorum",
    node: "rabbit@localhost",
    state: "running",
    durable: true,
    auto_delete: false,
    exclusive: false,
    arguments: {},
    messages: 15,
    messages_ready: 12,
    messages_unacknowledged: 3,
    consumers: 2,
    consumer_capacity: 0.94,
    consumer_details: [],
    members: ["rabbit@localhost"],
    online: ["rabbit@localhost"],
    message_stats: {},
  };
  if (pathname.includes("/bindings/")) return [];
  if (pathname.endsWith("/bindings")) return [];
  if (pathname.endsWith("/sessions"))
    return [
      {
        channel_number: 1,
        incoming_window: 100,
        remote_incoming_window: 100,
        remote_outgoing_window: 100,
        outgoing_unsettled_deliveries: 2,
        incoming_links: [],
        outgoing_links: [],
      },
    ];
  if (pathname.startsWith("/api/connections/")) {
    const name = decodeURIComponent(pathname.split("/").pop() ?? "");
    return name === "orders-worker"
      ? {
          ...connection,
          name,
          protocol: "AMQP 1-0",
          peer_host: "127.0.0.1",
          peer_port: 55000,
          channels: 1,
        }
      : connection;
  }
  if (pathname.startsWith("/api/channels/"))
    return {
      name: channel.name,
      node: "rabbit@localhost",
      connection_details: { name: "connection", peer_host: "127.0.0.1", peer_port: 55000 },
      user: "operator",
      vhost: "demo",
      number: 1,
      state: "running",
      consumer_count: 2,
      messages_unacknowledged: 3,
      messages_unconfirmed: 0,
      messages_uncommitted: 0,
      prefetch_count: 100,
      global_prefetch_count: 0,
      consumer_details: [],
      message_stats: {},
    };
  if (pathname.startsWith("/api/queues/")) {
    if (pathname.endsWith("/legacy-orders")) {
      return {
        ...queue,
        name: "legacy-orders",
        type: "classic",
        slave_nodes: ["rabbit@two"],
        synchronised_slave_nodes: [],
      };
    }
    if (pathname.endsWith("/events")) return { ...queue, name: "events", type: "stream" };
    return queue;
  }
  if (pathname.startsWith("/api/exchanges/")) {
    const name = decodeURIComponent(pathname.split("/").pop() ?? "");
    return {
      name,
      vhost: "demo",
      type: name === "amq.direct" ? "direct" : "topic",
      durable: true,
      auto_delete: false,
      internal: false,
      arguments: {},
      message_stats: {},
    };
  }
  if (pathname.startsWith("/api/nodes/"))
    return {
      name: "rabbit@localhost",
      type: "disc",
      running: true,
      uptime: 3600000,
      mem_used: 536870912,
      mem_limit: 2147483648,
      disk_free: 10737418240,
      disk_free_limit: 2000000000,
      processors: 8,
      applications: [],
      enabled_plugins: [],
      config_files: [],
      log_files: [],
    };
  if (pathname.endsWith("/permissions"))
    return [{ user: "operator", vhost: "demo", configure: ".*", write: ".*", read: ".*" }];
  if (pathname.endsWith("/topic-permissions"))
    return [
      { user: "operator", vhost: "demo", exchange: "orders.events", write: ".*", read: ".*" },
    ];
  if (pathname.startsWith("/api/users/")) return { name: "operator", tags: ["administrator"] };
  if (pathname.startsWith("/api/vhosts/"))
    return { name: "demo", cluster_state: { "rabbit@localhost": "running" } };
  if (pathname.startsWith("/api/policies/"))
    return {
      vhost: "demo",
      name: "demo",
      pattern: ".*",
      "apply-to": "queues",
      definition: { "message-ttl": 60000 },
      priority: 10,
    };
  if (pathname === "/api/connections")
    return paginated([
      connection,
      { ...connection, name: "orders-worker", protocol: "AMQP 1-0", ssl: false },
    ]);
  if (pathname === "/api/channels") return paginated([channel]);
  if (pathname === "/api/exchanges")
    return paginated([
      { name: "amq.direct", vhost: "demo", type: "direct", durable: true, arguments: {} },
      { name: "orders.events", vhost: "demo", type: "topic", durable: true, arguments: {} },
    ]);
  if (pathname === "/api/queues")
    return paginated([
      queue,
      {
        ...queue,
        name: "billing",
        messages: 0,
        messages_ready: 0,
        messages_unacknowledged: 0,
        consumers: 0,
      },
    ]);
  if (pathname === "/api/users")
    return [
      { name: "operator", tags: ["administrator"], limits: {} },
      { name: "monitoring", tags: ["monitoring"], limits: { "max-connections": 100 } },
    ];
  if (pathname === "/api/policies" || pathname === "/api/operator-policies")
    return [
      {
        vhost: "demo",
        name: "orders-ha",
        pattern: "^orders\\.",
        "apply-to": "queues",
        definition: { "ha-mode": "all" },
        priority: 10,
      },
    ];
  if (pathname === "/api/vhost-limits")
    return [{ vhost: "demo", value: { "max-connections": 100 } }];
  if (pathname === "/api/user-limits")
    return [{ user: "operator", value: { "max-connections": 50 } }];
  if (pathname === "/api/feature-flags")
    return [
      { name: "quorum_queue", desc: "Quorum queues", state: "enabled", provided_by: "rabbit" },
      { name: "stream_queue", desc: "Stream queues", state: "disabled", provided_by: "rabbit" },
    ];
  if (pathname === "/api/deprecated-features")
    return [{ name: "classic_mirrored_queues", desc: "Classic mirrored queues" }];
  if (pathname === "/api/cluster-name") return { name: "rabbitlens-demo" };
  if (pathname.startsWith("/api/federation-links"))
    return [
      {
        vhost: "demo",
        id: "orders-upstream",
        node: "rabbit@localhost",
        upstream: "remote-orders",
        exchange: "orders.events",
        type: "exchange",
        status: "running",
        uri: "amqp://remote:5672",
        timestamp: "2026-12-05T08:00:00Z",
      },
      {
        vhost: "demo",
        id: "billing-upstream",
        node: "rabbit@localhost",
        upstream: "remote-billing",
        queue: "billing",
        type: "queue",
        status: "error",
        uri: "amqp://billing-remote:5672",
        timestamp: "2026-12-05T08:05:00Z",
        error: "Connection unavailable",
      },
    ];
  if (pathname.startsWith("/api/shovels"))
    return [
      {
        vhost: "demo",
        name: "orders-import",
        node: "rabbit@localhost",
        type: "dynamic",
        state: "running",
        src_uri: "amqp://source",
        dest_uri: "amqp://destination",
        timestamp: "2026-12-05T08:00:00Z",
      },
      {
        vhost: "demo",
        name: "billing-replay",
        node: "rabbit@localhost",
        type: "static",
        state: "terminated",
        src_uri: "amqp://source",
        dest_uri: "amqp://destination",
        timestamp: "2026-12-05T08:05:00Z",
        error: "Connection unavailable",
      },
    ];
  if (pathname === "/api/parameters/federation-upstream")
    return [
      {
        component: "federation-upstream",
        vhost: "demo",
        name: "remote-orders",
        value: { uri: "amqp://remote" },
      },
    ];
  if (pathname.startsWith("/api/parameters/federation-upstream/")) {
    return {
      component: "federation-upstream",
      vhost: "demo",
      name: "remote-orders",
      value: { uri: "amqp://remote" },
    };
  }
  if (pathname === "/api/parameters/shovel")
    return [
      {
        component: "shovel",
        vhost: "demo",
        name: "orders-import",
        value: {
          "src-uri": "amqp://source",
          "dest-uri": "amqp://destination",
          "src-queue": "orders",
          "dest-queue": "orders-copy",
        },
      },
    ];
  if (pathname.startsWith("/api/parameters/shovel/")) {
    return {
      component: "shovel",
      vhost: "demo",
      name: "orders-import",
      value: { "src-uri": "amqp://source", "dest-uri": "amqp://destination" },
    };
  }
  if (pathname === "/api/stream/connections")
    return paginated([
      {
        name: "stream-1",
        vhost: "demo",
        user: "operator",
        node: "rabbit@localhost",
        state: "running",
        ssl: true,
        protocol: "stream",
        client_properties: { connection_name: "orders-writer" },
      },
    ]);
  if (pathname.includes("/publishers") || pathname.includes("/consumers")) return [];
  if (pathname.startsWith("/api/stream/connections/")) {
    return {
      name: "stream-1",
      vhost: "demo",
      state: "running",
      ssl: false,
      protocol: "stream",
    };
  }
  if (pathname.startsWith("/api/top/ets/")) {
    return {
      node: "rabbit@localhost",
      row_count: 20,
      ets_tables: [
        {
          name: "rabbit_queue_index",
          owner: "<0.42.0>",
          memory: 262144,
          size: 8400,
          type: "set",
          named_table: true,
          protection: "protected",
          compressed: false,
        },
      ],
    };
  }
  if (pathname.startsWith("/api/top/")) {
    return {
      node: "rabbit@localhost",
      row_count: 20,
      processes: [
        {
          pid: "<0.123.0>",
          name: { name: "rabbit_reader", type: "connection" },
          memory: 8192,
          reductions: 10500,
          reduction_delta: 240,
          message_queue_len: 0,
        },
      ],
    };
  }
  if (pathname.startsWith("/api/process/")) {
    return {
      pid: "<0.123.0>",
      name: { name: "rabbit_reader" },
      memory: 1,
      reductions: 0,
      message_queue_len: 0,
    };
  }
  if (pathname.startsWith("/api/traces/node/")) {
    return pathname.split("/").length > 5
      ? { vhost: "demo", name: "orders-trace", format: "json", pattern: "#" }
      : [
          {
            vhost: "demo",
            name: "orders-trace",
            format: "json",
            pattern: "orders.#",
            max_payload_bytes: 4096,
          },
        ];
  }
  if (pathname.startsWith("/api/trace-files/node/"))
    return [{ name: "orders-trace.log", size: 524288, mtime: "2026-12-05T08:30:00Z" }];
  return [];
}

function concreteRoute(entry: ParityEntry): string {
  const names: Record<string, string> = {
    "federation-upstream-update": "remote-orders",
    "dynamic-shovel-update": "orders-import",
    "stream-connection-detail": "stream-1",
    "tracing-detail": "orders-trace",
    "connection-amqp10-sessions": "orders-worker",
    "channel-consumer-details": encodeURIComponent("127.0.0.1:5672 -> 192.168.1.10:42356 (1)"),
    "queue-consumer-replication-details": "orders",
    "queue-publish-direct": "orders",
    "queue-sync-actions": "legacy-orders",
    "queue-move-messages": "orders",
    "stream-queue-publishers": "events",
    "node-operational-diagnostics": "rabbit@localhost",
    "top-process-detail": encodeURIComponent("<0.123.0>"),
  };
  return entry.rabbitLensRoute
    .replace(":node", encodeURIComponent("rabbit@localhost"))
    .replace(":vhost", "demo")
    .replace(":pid", names[entry.sourceKey] ?? encodeURIComponent("<0.123.0>"))
    .replace(":name", names[entry.sourceKey] ?? "demo");
}

test("every covered parity route renders without the generic request boundary", async ({
  page,
  scenario,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Route parity is browser-independent.");

  // This is an intentional exhaustive route sweep. Firefox/WebKit take longer
  // than Chromium to mount all extension routes, so its budget must describe
  // the work rather than inherit the default single-flow timeout.
  test.setTimeout(120_000);

  const manifest = JSON.parse(await fs.readFile(manifestPath, "utf-8")) as ParityEntry[];
  const covered = manifest.filter((entry) => entry.status === "covered");
  expect(covered.length).toBeGreaterThan(0);

  await page.route("**/api/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    await route.fulfill({ json: apiFixture(pathname) });
  });
  await scenario({
    role: "administrator",
    vhosts: ["demo"],
    plugins: ["federation", "shovel", "stream", "top", "tracing"],
  });

  if (reviewOutputDir) {
    await fs.mkdir(reviewOutputDir, { recursive: true });
    await page.addInitScript(
      (theme: "light" | "dark") => {
        localStorage.setItem("rabbitlens.theme", theme);
        localStorage.setItem("rabbitlens.locale", "en");
        localStorage.setItem("rabbitlens.sidebar", "expanded");
      },
      process.env.RABBITLENS_REVIEW_THEME === "dark" ? "dark" : "light",
    );
  }

  await page.goto("/login");
  if (reviewOutputDir) {
    await expect(page.getByLabel("Username")).toBeVisible();
    await page.screenshot({
      path: path.join(reviewOutputDir, "login.png"),
      fullPage: true,
      animations: "disabled",
    });
  }
  await page.getByLabel("Username").fill("operator");
  await page.locator("#password").fill("secret");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("region", { name: "Cluster health" })).toBeVisible();

  const additionalRoutes = [
    ["/nodes/rabbit%40localhost", "node-detail"],
    [
      `/connections/${encodeURIComponent("127.0.0.1:5672 -> 192.168.1.10:42356")}`,
      "connection-detail",
    ],
    [
      `/channels/${encodeURIComponent("127.0.0.1:5672 -> 192.168.1.10:42356 (1)")}`,
      "channel-detail",
    ],
    ["/exchanges/demo/amq.direct", "exchange-detail"],
    ["/queues/demo/orders", "queue-detail"],
    ["/admin/users/operator", "admin-user-detail"],
    ["/admin/vhosts/demo", "admin-vhost-detail"],
    ["/admin/policies/demo/demo", "admin-policy-detail"],
  ] as const;
  const routes = [
    ...covered.map((entry) => [concreteRoute(entry), entry.sourceKey] as const),
    ...additionalRoutes,
  ];
  const dialogRoutes = new Set([
    "federation-upstream-create",
    "queue-publish-direct",
    "queue-move-messages",
    "queue-sync-actions",
    "dynamic-shovel-create",
    "federation-upstream-delete",
    "dynamic-shovel-delete",
    "tracing-create",
    "tracing-delete",
    "tracing-file-delete",
  ]);
  for (const [route, sourceKey] of routes) {
    await test.step(`${sourceKey}: ${route}`, async () => {
      await page.evaluate((nextRoute) => {
        window.history.pushState(window.history.state, "", nextRoute);
        window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }));
      }, route);
      await expect(page).toHaveURL(new URL(route, page.url()).href);
      if (reviewBaseline) {
        await expect(page.locator("main, #main-content"))
          .toBeVisible({ timeout: 5_000 })
          .catch(() => {});
        await expect(page.locator('[data-slot="skeleton"]'))
          .toHaveCount(0, { timeout: 5_000 })
          .catch(() => {});
        await expect(page.locator('[aria-busy="true"]'))
          .toHaveCount(0, { timeout: 5_000 })
          .catch(() => {});
      } else {
        await expect(page.locator("main, #main-content")).toBeVisible();
        await expect(page.locator("main h1").first()).toBeVisible();
        await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0);
        await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
        await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0);
        await expect(page.getByText("RabbitMQ request failed", { exact: false })).toHaveCount(0);
        await expect(page.getByText("An unexpected error occurred", { exact: false })).toHaveCount(
          0,
        );
        if (sourceKey === "federation-status") {
          await expect(page.getByRole("table", { name: "Federation status" })).toBeVisible();
          await expect(page.getByText("remote-orders", { exact: true })).toBeVisible();
          const sidebarState = await page.evaluate(() => {
            const content = document.querySelector<HTMLElement>('[data-sidebar="content"]');
            const active = content?.querySelector<HTMLElement>('[aria-current="page"]');
            const group = active?.closest<HTMLElement>('[data-sidebar="group"]');
            const label = group?.querySelector<HTMLElement>('[data-sidebar="group-label"]');
            if (!content || !active || !label) return null;
            const contentBounds = content.getBoundingClientRect();
            const activeBounds = active.getBoundingClientRect();
            const labelBounds = label.getBoundingClientRect();
            return {
              contentTop: contentBounds.top,
              contentBottom: contentBounds.bottom,
              activeTop: activeBounds.top,
              activeBottom: activeBounds.bottom,
              groupLabelTop: labelBounds.top,
            };
          });
          expect(sidebarState).not.toBeNull();
          if (sidebarState) {
            expect(sidebarState.groupLabelTop).toBeLessThanOrEqual(sidebarState.contentTop + 48);
            expect(sidebarState.activeTop).toBeGreaterThanOrEqual(sidebarState.contentTop);
            expect(sidebarState.activeBottom).toBeLessThanOrEqual(sidebarState.contentBottom);
          }
        }
        if (sourceKey === "queues") {
          await expect(page.getByRole("link", { name: "Open details for orders" })).toHaveAttribute(
            "href",
            "/queues/demo/orders",
          );
        }
        if (sourceKey === "exchanges") {
          await expect(
            page.getByRole("link", { name: "Open details for amq.direct" }),
          ).toHaveAttribute("href", "/exchanges/demo/amq.direct");
        }
        if (sourceKey === "top-processes") {
          await expect(page.getByRole("heading", { level: 1, name: "Processes" })).toBeVisible();
          await expect(page.getByRole("row", { name: /rabbit_reader/ })).toBeVisible();
        }
        if (sourceKey === "stream-queue-publishers") {
          await expect(page.getByText("No stream publishers.", { exact: true })).toBeVisible();
        }
        if (sourceKey === "stream-connection-detail") {
          await expect(page.getByText("TLS encryption disabled", { exact: true })).toBeVisible();
        }
      }
      if (reviewOutputDir) {
        if (reviewBaseline) {
          if (sourceKey === "tracing-file-delete") {
            const tab = page.getByRole("tab", { name: "Trace log files" });
            try {
              await tab.first().waitFor({ state: "visible", timeout: 5_000 });
              await tab.first().click({ timeout: 1_000 });
            } catch {}
          }
          const actionNames: Record<string, string> = {
            "federation-upstream-create": "Add a new upstream",
            "queue-publish-direct": "Publish message",
            "queue-move-messages": "Move messages",
            "queue-sync-actions": "Synchronize mirrors",
            "dynamic-shovel-create": "Add shovel",
            "federation-upstream-delete": "Delete remote-orders",
            "dynamic-shovel-delete": "Delete orders-import",
            "tracing-create": "Add a new trace",
            "tracing-delete": "Stop trace orders-trace",
            "tracing-file-delete": "Delete trace file orders-trace.log",
          };
          const actionName = actionNames[sourceKey];
          if (actionName) {
            const action = page.getByRole("button", { name: actionName });
            try {
              await action.first().waitFor({ state: "visible", timeout: 5_000 });
              await action.first().click({ timeout: 1_000 });
              await page
                .locator('[role="dialog"], [role="alertdialog"]')
                .first()
                .waitFor({ state: "visible", timeout: 1_000 })
                .catch(() => {});
            } catch {}
          }
        } else if (sourceKey === "federation-upstream-create") {
          await page.getByRole("button", { name: "Add a new upstream" }).click();
          await expect(page.getByRole("dialog")).toBeVisible();
        } else if (sourceKey === "queue-publish-direct") {
          await page.getByRole("button", { name: "Publish message" }).click();
          await expect(page.getByRole("dialog")).toBeVisible();
        } else if (sourceKey === "queue-move-messages") {
          await page.getByRole("button", { name: "Move messages" }).click();
          await expect(page.getByRole("dialog")).toBeVisible();
        } else if (sourceKey === "queue-sync-actions") {
          await page.getByRole("button", { name: "Synchronize mirrors" }).click();
          await expect(
            page.getByRole("alertdialog", { name: "Synchronize mirrors" }),
          ).toBeVisible();
        } else if (sourceKey === "dynamic-shovel-create") {
          await page.getByRole("button", { name: "Add shovel" }).click();
          await expect(page.getByRole("dialog")).toBeVisible();
        } else if (sourceKey === "federation-upstream-delete") {
          await page.getByRole("button", { name: "Delete remote-orders" }).click();
          await expect(page.getByRole("alertdialog")).toBeVisible();
        } else if (sourceKey === "dynamic-shovel-delete") {
          await page.getByRole("button", { name: "Delete orders-import" }).click();
          await expect(page.getByRole("alertdialog")).toBeVisible();
        } else if (sourceKey === "tracing-delete") {
          await page.getByRole("button", { name: "Stop trace orders-trace" }).click();
          await expect(page.getByRole("alertdialog", { name: "Stop trace" })).toBeVisible();
        } else if (sourceKey === "tracing-create") {
          await page.getByRole("button", { name: "Add a new trace" }).click();
          await expect(page.getByRole("dialog")).toBeVisible();
        } else if (sourceKey === "tracing-file-delete") {
          await page.getByRole("tab", { name: "Trace log files" }).click();
          await page.getByRole("button", { name: "Delete trace file orders-trace.log" }).click();
          await expect(page.getByRole("alertdialog", { name: "Delete trace file" })).toBeVisible();
        }
        const dialogOpen = await page
          .locator('[role="dialog"], [role="alertdialog"]')
          .first()
          .isVisible()
          .catch(() => false);
        await page.screenshot({
          path: path.join(reviewOutputDir, `${sourceKey}.png`),
          fullPage: reviewBaseline ? !dialogOpen : !dialogRoutes.has(sourceKey),
          animations: "disabled",
        });
        if (sourceKey === "federation-status" && !reviewBaseline) {
          const errorDetailsName = "View error details for remote-billing";
          await page.getByRole("button", { name: errorDetailsName }).click();
          await expect(page.getByRole("dialog", { name: errorDetailsName })).toBeVisible();
          await page.screenshot({
            path: path.join(reviewOutputDir, "federation-error-details.png"),
            animations: "disabled",
          });
        }
        await page.keyboard.press("Escape");
      }
    });
  }

  if (reviewOutputDir) {
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileQueueRoute = "/queues/demo/orders";
    await page.evaluate((nextRoute) => {
      window.history.pushState(window.history.state, "", nextRoute);
      window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }));
    }, mobileQueueRoute);
    await expect(page).toHaveURL(new URL(mobileQueueRoute, page.url()).href);
    if (reviewBaseline) {
      await expect(page.locator("main, #main-content"))
        .toBeVisible({ timeout: 5_000 })
        .catch(() => {});
      await expect(page.locator('[data-slot="skeleton"]'))
        .toHaveCount(0, { timeout: 5_000 })
        .catch(() => {});
      await expect(page.locator('[aria-busy="true"]'))
        .toHaveCount(0, { timeout: 5_000 })
        .catch(() => {});
    } else {
      await expect(page.getByRole("heading", { level: 1, name: "orders" })).toBeVisible();
      await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0);
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
      await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0);
    }
    await page.screenshot({
      path: path.join(reviewOutputDir, "queue-detail-mobile.png"),
      fullPage: true,
      animations: "disabled",
    });
    await page.getByRole("button", { name: "Move messages" }).click();
    const moveDialog = page.getByRole("dialog");
    await expect(moveDialog).toBeVisible();
    await page.screenshot({
      path: path.join(reviewOutputDir, "queue-move-messages-mobile.png"),
      animations: "disabled",
    });
  }
});
