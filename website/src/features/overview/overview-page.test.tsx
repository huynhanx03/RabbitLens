import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { OverviewPage } from "./overview-page";
import { server } from "@/test/server";
import { http, HttpResponse } from "msw";
import { ManagementApiClient } from "@/api/management-api-client";
import {
  createRootRouteWithContext,
  createRouter,
  createMemoryHistory,
  RouterProvider,
} from "@tanstack/react-router";

describe("OverviewPage", () => {
  const setup = (tags: string[] = ["administrator"]) => {
    const apiClient = new ManagementApiClient({
      baseUrl: "http://localhost/api",
      getSession: () => ({ type: "basic", authorization: "Basic XYZ" }),
      timeoutMs: 1000,
      fetcher: fetch,
      onUnauthorized: vi.fn(),
    });

    const rootRoute = createRootRouteWithContext<any>()({
      component: () => <OverviewPage />,
    });
    const router = createRouter({
      routeTree: rootRoute,
      history: createMemoryHistory({ initialEntries: ["/"] }),
      context: {
        apiClient,
        auth: { user: { name: "admin", tags } },
      },
    });

    renderWithProviders(<RouterProvider router={router} />);
  };

  it("renders overview totals and metrics", async () => {
    server.use(
      http.get("http://localhost/api/overview", () => {
        return HttpResponse.json({
          rabbitmq_version: "4.0.0",
          erlang_version: "27.0",
          management_version: "4.0.0",
          cluster_name: "test-cluster",
          disable_stats: false,
          rates_mode: "detailed",
          message_stats: {
            publish_details: { rate: 25.5 },
            deliver_get_details: { rate: 20.1 },
            ack_details: { rate: 18.7 },
          },
          object_totals: {
            connections: 10,
            channels: 25,
            exchanges: 8,
            queues: 15,
            consumers: 40,
          },
          queue_totals: {
            messages_ready: 12,
            messages_unacknowledged: 3,
            messages: 15,
          },
        });
      }),
      http.get("http://localhost/api/nodes", () => {
        return HttpResponse.json([
          { name: "rabbit@one", running: true },
          { name: "rabbit@two", running: false },
        ]);
      }),
    );

    setup();

    await screen.findByText("Connections", {}, { timeout: 3000 });
    expect(screen.queryByText("test-cluster")).not.toBeInTheDocument();
    const objectTotals = screen.getByRole("region", { name: "Object totals" });
    expect(within(objectTotals).getByText("Connections")).toBeInTheDocument();
    expect(within(objectTotals).getByText("10")).toBeInTheDocument();
    const readyMessages = screen.getByRole("group", { name: "Ready messages" });
    expect(readyMessages).toHaveTextContent("12");
    expect(readyMessages).toHaveAccessibleDescription(/waiting for consumers/i);
    expect(within(readyMessages).getByText(/waiting for consumers/i)).toBeVisible();
    expect(screen.getByRole("group", { name: "Running nodes" })).toHaveTextContent("1");
    expect(screen.getByRole("region", { name: "Message totals" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Current message rates" })).toBeVisible();
    expect(screen.getByRole("group", { name: "Publish" })).toHaveTextContent("25.5 msg/s");
    expect(screen.getByRole("group", { name: "Deliver" })).toHaveTextContent("20.1 msg/s");
    expect(screen.getByRole("group", { name: "Acknowledge" })).toHaveTextContent("18.7 msg/s");
    expect(screen.getAllByText("1")).toHaveLength(2);
  });

  it("orders the overview by health, workload, and inventory", async () => {
    setup();

    const clusterHealth = await screen.findByRole("region", { name: "Cluster health" });
    const workload = screen.getByRole("region", { name: "Message totals" });
    const objectTotals = screen.getByRole("region", { name: "Object totals" });

    expect(clusterHealth.compareDocumentPosition(workload)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(workload.compareDocumentPosition(objectTotals)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("handles missing stats gracefully", async () => {
    server.use(
      http.get("http://localhost/api/overview", () => {
        return HttpResponse.json({
          rabbitmq_version: "4.0.0",
          erlang_version: "27.0",
          management_version: "4.0.0",
          cluster_name: "test-cluster",
          disable_stats: true,
        });
      }),
      http.get("http://localhost/api/nodes", () => {
        return HttpResponse.json([{ name: "rabbit@one", running: true }]);
      }),
    );

    setup();

    await screen.findByText(/Statistics are globally disabled/, {}, { timeout: 3000 });
    expect(screen.queryByText("test-cluster")).not.toBeInTheDocument();
    expect(screen.getByText(/Statistics are globally disabled/)).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Current message rates" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText("Unavailable").length).toBeGreaterThan(0);
    const readyMessages = screen.getByRole("group", { name: "Ready messages" });
    expect(readyMessages).toHaveTextContent("Unavailable");
    expect(readyMessages).not.toHaveAccessibleDescription(/backlog/i);
  });

  it("reports zero queue totals as healthy without treating missing totals as zero", async () => {
    server.use(
      http.get("http://localhost/api/overview", () => {
        return HttpResponse.json({
          rabbitmq_version: "4.0.0",
          erlang_version: "27.0",
          management_version: "4.0.0",
          cluster_name: "test-cluster",
          disable_stats: false,
          rates_mode: "detailed",
          message_stats: {
            publish_details: { rate: 0 },
            deliver_get_details: { rate: 0 },
            ack_details: { rate: 0 },
          },
          object_totals: { connections: 0, channels: 0, exchanges: 0, queues: 0, consumers: 0 },
          queue_totals: { messages_ready: 0, messages_unacknowledged: 0, messages: 0 },
        });
      }),
      http.get("http://localhost/api/nodes", () => HttpResponse.json([])),
    );

    setup();

    const readyMessages = await screen.findByRole("group", { name: "Ready messages" });
    expect(readyMessages).toHaveTextContent("0");
    expect(readyMessages).toHaveAccessibleDescription(/no .*backlog/i);
    expect(within(readyMessages).getByText(/no .*backlog/i)).toBeVisible();
    expect(screen.getByRole("group", { name: "Publish" })).toHaveTextContent("0 msg/s");
    expect(
      screen.getByRole("group", { name: "Unacknowledged messages" }),
    ).toHaveAccessibleDescription(/no .*awaiting acknowledgement/i);
  });

  it("shows incomplete queue totals as unavailable instead of zero", async () => {
    server.use(
      http.get("http://localhost/api/overview", () => {
        return HttpResponse.json({
          rabbitmq_version: "4.0.0",
          erlang_version: "27.0",
          management_version: "4.0.0",
          cluster_name: "test-cluster",
          disable_stats: false,
          rates_mode: "detailed",
          object_totals: { connections: 1, channels: 1, exchanges: 1, queues: 1, consumers: 1 },
        });
      }),
      http.get("http://localhost/api/nodes", () => HttpResponse.json([])),
    );

    setup();

    const readyMessages = await screen.findByRole("group", { name: "Ready messages" });
    expect(readyMessages).toHaveTextContent("Unavailable");
    expect(readyMessages).not.toHaveAccessibleDescription(/backlog/i);
    expect(screen.getByRole("group", { name: "Publish" })).toHaveTextContent("Unavailable");
  });

  it("omits node health for users without monitoring permission", async () => {
    server.use(
      http.get("http://localhost/api/overview", () => {
        return HttpResponse.json({
          rabbitmq_version: "4.0.0",
          erlang_version: "27.0",
          management_version: "4.0.0",
          cluster_name: "test-cluster",
          disable_stats: false,
          object_totals: { connections: 1, channels: 1, exchanges: 1, queues: 1, consumers: 1 },
          queue_totals: { messages_ready: 0, messages_unacknowledged: 0, messages: 0 },
        });
      }),
    );

    setup([]);

    expect(await screen.findByRole("region", { name: "Message totals" })).toBeVisible();
    expect(screen.queryByRole("region", { name: "Node health" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Running nodes" })).not.toBeInTheDocument();
    expect(screen.getByText("Unknown")).toBeVisible();
    expect(screen.getByText("Nodes", { selector: "dt" }).nextElementSibling).toHaveTextContent(
      "Unavailable",
    );
  });

  it("keeps overview metrics visible when node health cannot be loaded", async () => {
    server.use(
      http.get("http://localhost/api/overview", () => {
        return HttpResponse.json({
          rabbitmq_version: "4.0.0",
          erlang_version: "27.0",
          management_version: "4.0.0",
          cluster_name: "test-cluster",
          disable_stats: false,
          rates_mode: "detailed",
          object_totals: { connections: 4, channels: 8, exchanges: 2, queues: 3, consumers: 6 },
          queue_totals: { messages_ready: 5, messages_unacknowledged: 1, messages: 6 },
        });
      }),
      http.get("http://localhost/api/nodes", () => {
        return HttpResponse.json({ error: "node service unavailable" }, { status: 500 });
      }),
    );

    setup();

    expect(await screen.findByRole("region", { name: "Object totals" })).toBeVisible();
    expect(screen.getByRole("group", { name: "Ready messages" })).toHaveTextContent("5");
    const nodeHealth = screen.getByRole("region", { name: "Node health" });
    expect(screen.getByText("Unknown")).toBeVisible();
    expect(within(nodeHealth).getByRole("alert")).toBeVisible();
    expect(within(nodeHealth).getByRole("button", { name: "Try again" })).toBeVisible();
    expect(
      within(nodeHealth).queryByRole("group", { name: "Running nodes" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Operational")).not.toBeInTheDocument();
  });
});
