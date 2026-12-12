import { describe, expect, it, vi } from "vitest";
import { deleteQueue, getMessages, getQueues, getQueue, runQueueAction } from "./queue-api";
import { ManagementApiClient } from "@/api/management-api-client";

describe("queue API", () => {
  const getSession = vi.fn().mockReturnValue({ type: "anonymous" });
  const onUnauthorized = vi.fn();

  it.each([
    { ifEmpty: true, ifUnused: false, expected: { "if-empty": "true" } },
    { ifEmpty: false, ifUnused: true, expected: { "if-unused": "true" } },
    { ifEmpty: true, ifUnused: true, expected: { "if-unused": "true", "if-empty": "true" } },
  ])(
    "sends the selected broker deletion guards: $expected",
    async ({ ifEmpty, ifUnused, expected }) => {
      const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
      const client = new ManagementApiClient({
        baseUrl: "http://localhost:15672/api",
        getSession,
        timeoutMs: 1000,
        onUnauthorized,
        fetcher,
      });

      await deleteQueue(client, "/", "orders/main", { ifEmpty, ifUnused });

      expect(fetcher).toHaveBeenCalledTimes(1);
      const [target, init] = fetcher.mock.calls[0]!;
      const url = new URL(String(target));
      expect(init?.method).toBe("DELETE");
      expect(url.pathname).toBe("/api/queues/%2F/orders%2Fmain");
      expect(Object.fromEntries(url.searchParams)).toEqual(expected);
    },
  );

  it("builds the correct list URL with search params", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [],
          filtered_count: 0,
          item_count: 0,
          page: 1,
          page_count: 0,
          page_size: 100,
          total_count: 0,
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    const client = new ManagementApiClient({
      baseUrl: "http://localhost:15672/api",
      getSession,
      timeoutMs: 1000,
      onUnauthorized,
      fetcher,
    });

    await getQueues(client, {
      page: 1,
      pageSize: 50,
      name: "my-",
      useRegex: false,
      sortReverse: false,
    });

    expect(fetcher).toHaveBeenCalledWith(
      "http://localhost:15672/api/queues?page=1&page_size=50&name=my-",
      expect.any(Object),
    );
  });

  it("builds the correct detail URL with encoding for vhost and name", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ name: "my-queue" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const client = new ManagementApiClient({
      baseUrl: "http://localhost:15672/api",
      getSession,
      timeoutMs: 1000,
      onUnauthorized,
      fetcher,
    });

    // Special characters in vhost and queue name
    await getQueue(client, "/my-vhost", "my/queue");

    expect(fetcher).toHaveBeenCalledWith(
      "http://localhost:15672/api/queues/%2Fmy-vhost/my%2Fqueue",
      expect.any(Object),
    );
  });

  it("parses get-message responses through the queue domain schema", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            payload_bytes: 5,
            redelivered: false,
            exchange: "events",
            routing_key: "created",
            message_count: 0,
            properties: {},
            payload: "hello",
            payload_encoding: "string",
          },
        ]),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );
    const client = new ManagementApiClient({
      baseUrl: "http://localhost:15672/api",
      getSession,
      timeoutMs: 1000,
      onUnauthorized,
      fetcher,
    });

    const messages = await getMessages(client, "/", "orders", {
      count: 1,
      ackmode: "ack_requeue_true",
      encoding: "auto",
    });

    expect(messages[0]?.payload).toBe("hello");
    expect(fetcher).toHaveBeenCalledWith(
      "http://localhost:15672/api/queues/%2F/orders/get",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("posts a typed synchronization action to the encoded queue path", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    const client = new ManagementApiClient({
      baseUrl: "http://localhost:15672/api",
      getSession,
      timeoutMs: 1000,
      onUnauthorized,
      fetcher,
    });

    await runQueueAction(client, "/", "orders/priority", "sync");

    expect(fetcher).toHaveBeenCalledWith(
      "http://localhost:15672/api/queues/%2F/orders%2Fpriority/actions",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ action: "sync" }) }),
    );
  });
});
