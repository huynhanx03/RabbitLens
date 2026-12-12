import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColumnDef } from "@tanstack/react-table";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { DataTable } from "./data-table";

type Row = { name: string; state: string };

const columns: ColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name", meta: { variant: "code", wrap: "break" } },
  {
    accessorKey: "state",
    header: "State",
    meta: { align: "center", className: "hidden md:table-cell", variant: "status" },
    enableSorting: true,
  },
  {
    id: "actions",
    header: "Actions",
    meta: { align: "center", variant: "actions" },
    cell: () => <button type="button">Open menu</button>,
  },
];

describe("DataTable", () => {
  it("provides a labelled, sticky and responsive table surface", () => {
    renderWithProviders(
      <DataTable
        ariaLabel="Connections"
        columns={columns}
        data={[{ name: "client-1", state: "running" }]}
      />,
    );

    expect(screen.getByRole("table", { name: "Connections" })).toBeVisible();
    expect(screen.getByRole("region", { name: "Scrollable table: Connections" })).toHaveAttribute(
      "tabindex",
      "0",
    );
    expect(screen.getAllByRole("rowgroup")[0]).toHaveClass("sticky");
    expect(screen.getByRole("columnheader", { name: "State" })).toHaveClass(
      "hidden",
      "md:table-cell",
      "text-center",
    );
    expect(screen.getByRole("columnheader", { name: "Actions" })).toHaveClass(
      "w-12",
      "text-center",
    );
    expect(screen.getByRole("cell", { name: "client-1" })).toHaveClass(
      "font-mono",
      "whitespace-normal",
      "break-words",
    );
    expect(screen.getByRole("cell", { name: "running" })).toHaveClass("text-center");
    expect(screen.getByRole("row", { name: /client-1/i })).toHaveClass("rl-data-row");
    expect(screen.getByRole("button", { name: /State/i })).toHaveClass(
      "rl-sort-control",
      "justify-center",
    );
  });

  it("renders a supplied empty state", () => {
    renderWithProviders(
      <DataTable
        ariaLabel="Connections"
        columns={columns}
        data={[]}
        emptyState={<div>No matching connections</div>}
      />,
    );

    expect(screen.getByText("No matching connections").parentElement).toHaveClass("rl-table-empty");
  });

  it("announces loading outside the busy table content", () => {
    renderWithProviders(
      <DataTable ariaLabel="Connections" columns={columns} data={[]} isLoading />,
    );

    const status = screen.getByRole("status");
    const table = screen.getByRole("table", { name: "Connections" });

    expect(table).toHaveAttribute("aria-busy", "true");
    expect(status.closest('[aria-busy="true"]')).toBeNull();
  });

  it("gives a next step when a collection has no rows", () => {
    renderWithProviders(<DataTable ariaLabel="Connections" columns={columns} data={[]} />);

    expect(screen.getByText("Try a different filter or refresh the view.")).toBeVisible();
  });

  it("does not activate the row from an interactive child", async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    renderWithProviders(
      <DataTable
        ariaLabel="Connections"
        columns={columns}
        data={[{ name: "client-1", state: "running" }]}
        onRowClick={onRowClick}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    expect(onRowClick).not.toHaveBeenCalled();
    await user.click(screen.getByText("client-1"));
    expect(onRowClick).toHaveBeenCalledOnce();
  });

  it("exposes row navigation as a keyboard-operable primary control", async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    renderWithProviders(
      <DataTable
        ariaLabel="Connections"
        columns={columns}
        data={[{ name: "client-1", state: "running" }]}
        onRowClick={onRowClick}
      />,
    );

    const primaryAction = screen.getByRole("button", { name: "Open details for client-1" });
    primaryAction.focus();
    await user.keyboard("{Enter}");

    expect(onRowClick).toHaveBeenCalledWith({ name: "client-1", state: "running" });
  });

  it("preserves native link behavior for navigable rows", () => {
    renderWithProviders(
      <DataTable
        ariaLabel="Connections"
        columns={columns}
        data={[{ name: "client-1", state: "running" }]}
        getRowId={(row) => row.name}
        onRowClick={vi.fn()}
        renderRowNavigationLink={(row, children, props) => (
          <a href={`/connections/${row.name}`} {...props}>
            {children}
          </a>
        )}
      />,
    );

    const detailLink = screen.getByRole("link", { name: "Open details for client-1" });
    expect(detailLink).toHaveAttribute("href", "/connections/client-1");
  });

  it("shows directional scroll controls when table columns extend beyond the viewport", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <DataTable
        ariaLabel="Connections"
        columns={columns}
        data={[{ name: "client-1", state: "running" }]}
      />,
    );

    const viewport = screen.getByRole("region", { name: "Scrollable table: Connections" });
    Object.defineProperty(viewport, "clientWidth", { configurable: true, value: 400 });
    Object.defineProperty(viewport, "scrollWidth", { configurable: true, value: 900 });
    fireEvent(window, new Event("resize"));

    await user.click(screen.getByRole("button", { name: "Scroll table right" }));

    expect(viewport.scrollLeft).toBe(300);
    const scrollLeftButton = screen.getByRole("button", { name: "Scroll table left" });
    expect(scrollLeftButton).toBeVisible();
    expect(viewport).not.toContainElement(scrollLeftButton);
  });
});
