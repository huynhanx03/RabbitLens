import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { QueueListPage } from "./queue-list-page";
import { mockPaginatedQueues } from "@/test/fixtures/queues";

const mockClient = {
  request: vi.fn(),
  requestVoid: vi.fn(),
};
const navigate = vi.fn();

vi.mock("@tanstack/react-router", async () => {
  const actual = await vi.importActual("@tanstack/react-router");
  return {
    ...actual,
    Link: ({
      children,
      params,
    }: {
      children: React.ReactNode;
      params: { vhost: string; name: string };
    }) => (
      <a href={`/queues/${encodeURIComponent(params.vhost)}/${encodeURIComponent(params.name)}`}>
        {children}
      </a>
    ),
    useRouteContext: () => ({
      apiClient: mockClient,
    }),
    useNavigate: () => navigate,
  };
});

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe("QueueListPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the queues table with data", async () => {
    mockClient.request.mockImplementation(async (path: string) => {
      if (path === "/overview") {
        return { rates_mode: "detailed" }; // Enable stats
      }
      return mockPaginatedQueues;
    });

    render(
      <QueueListPage
        search={{
          page: 1,
          pageSize: 100,
          name: "",
          useRegex: false,
          sortReverse: false,
        }}
      />,
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(screen.getByText("my-queue")).toBeInTheDocument();
      expect(screen.getByText("quorum-queue")).toBeInTheDocument();
    });

    // Check features badges
    expect(screen.getAllByText("D").length).toBeGreaterThan(0);

    // Check queue stats
    const table = screen.getByRole("table");
    const ready = within(table).getByText("10"); // Ready messages
    const unacked = within(table).getByText("5"); // Unacked messages
    const total = within(table).getByText("15"); // Total messages
    expect(ready).toBeInTheDocument();
    expect(unacked).toBeInTheDocument();
    expect(total).toBeInTheDocument();

    const summary = screen.getByRole("group", { name: /At a glance|Tổng quan nhanh/ });
    expect(within(summary).getByText("10", { exact: true })).toBeInTheDocument();
    expect(within(summary).getAllByText("2", { exact: true })).toHaveLength(2);
  });

  it("writes normalized filters and preserves native queue navigation", async () => {
    mockClient.request.mockImplementation(async (path: string) =>
      path === "/overview" ? { rates_mode: "detailed" } : mockPaginatedQueues,
    );
    render(
      <QueueListPage
        search={{
          page: 2,
          pageSize: 100,
          name: "",
          useRegex: false,
          sortReverse: false,
        }}
      />,
      { wrapper: createWrapper() },
    );

    await screen.findByText("my-queue");
    await userEvent.type(screen.getByLabelText("Filter by name"), "  orders  ");
    await userEvent.click(screen.getByRole("button", { name: "Filter" }));

    expect(navigate).toHaveBeenCalledWith({ search: expect.any(Function) });
    const filterUpdate = navigate.mock.calls[0]?.[0].search as (previous: object) => object;
    expect(filterUpdate({ page: 2, pageSize: 100, sortReverse: false })).toEqual({
      page: 1,
      pageSize: 100,
      sortReverse: false,
      name: "orders",
      useRegex: false,
    });

    expect(await screen.findByRole("link", { name: "my-queue" })).toHaveAttribute(
      "href",
      "/queues/%2F/my-queue",
    );

    await userEvent.click(within(screen.getByRole("row", { name: /my-queue/ })).getByText("10"));
    expect(navigate).toHaveBeenLastCalledWith({
      to: "/queues/$vhost/$name",
      params: { vhost: "/", name: "my-queue" },
    });
  });

  it("keeps an invalid regex local instead of changing the queue route search", async () => {
    mockClient.request.mockImplementation(async (path: string) =>
      path === "/overview" ? { rates_mode: "detailed" } : mockPaginatedQueues,
    );
    render(
      <QueueListPage
        search={{ page: 1, pageSize: 100, name: "", useRegex: false, sortReverse: false }}
      />,
      { wrapper: createWrapper() },
    );

    await screen.findByText("my-queue");
    await userEvent.click(screen.getByLabelText("Filter by name"));
    await userEvent.paste("[");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Filter" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Invalid regular expression.");
    expect(navigate).not.toHaveBeenCalled();
  });
});
