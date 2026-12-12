import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { useRouteContext, Link } from "@tanstack/react-router";
import { Activity, CircleStop, RefreshCw, Server } from "lucide-react";
import { AsyncState } from "@/components/shared/async-state";
import { CollectionSummary } from "@/components/shared/collection-summary";
import { DataTable } from "@/components/shared/data-table";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { type ColumnDef } from "@tanstack/react-table";
import { type NodeResponse } from "@/api/nodes-schema";
import { nodesListQueryOptions } from "@/domains/nodes/nodes-query";

export function NodesPage() {
  const { t, i18n } = useTranslation();
  const context = useRouteContext({ from: "__root__" });
  const query = useQuery(nodesListQueryOptions(context.apiClient, () => true));
  const nodes = query.data ?? [];
  const runningNodes = nodes.filter((node) => node.running).length;
  const stoppedNodes = nodes.length - runningNodes;
  const updatedAt = query.dataUpdatedAt
    ? new Intl.DateTimeFormat(i18n.language, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(query.dataUpdatedAt)
    : null;

  const columns: ColumnDef<NodeResponse>[] = [
    {
      accessorKey: "name",
      header: t("nodes.name"),
      cell: ({ row }) => {
        const name = row.getValue("name") as string;
        return (
          <Link
            to="/nodes/$name"
            params={{ name }}
            className="font-medium text-primary hover:underline"
          >
            {name}
          </Link>
        );
      },
    },
    {
      accessorKey: "type",
      header: t("common.type"),
    },
    {
      accessorKey: "running",
      header: t("nodes.status"),
      cell: ({ row }) => {
        const isRunning = row.getValue("running") as boolean;
        return isRunning ? (
          <StatusBadge variant="success">{t("nodes.running")}</StatusBadge>
        ) : (
          <StatusBadge variant="error">{t("nodes.stopped")}</StatusBadge>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <PageToolbar
        ariaLabel={t("nodes.toolbar")}
        primary={
          updatedAt ? (
            <p className="text-xs text-muted-foreground">
              {t("common.updatedAt", { time: updatedAt })}
            </p>
          ) : null
        }
        secondary={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            <RefreshCw
              aria-hidden="true"
              className={query.isFetching ? "size-4 animate-spin" : "size-4"}
            />
            {query.isFetching ? t("common.refreshing") : t("common.refresh")}
          </Button>
        }
      />

      {query.isSuccess ? (
        <CollectionSummary
          label={t("nodes.healthSummary")}
          items={[
            {
              label: t("nodes.totalNodes"),
              value: nodes.length,
              icon: <Server aria-hidden="true" />,
            },
            {
              label: t("nodes.running"),
              value: runningNodes,
              tone: "positive",
              icon: <Activity aria-hidden="true" />,
            },
            {
              label: t("nodes.stopped"),
              value: stoppedNodes,
              tone: stoppedNodes > 0 ? "critical" : "neutral",
              icon: <CircleStop aria-hidden="true" />,
            },
          ]}
        />
      ) : null}

      <AsyncState
        error={query.error}
        isError={query.isError}
        isPending={query.isPending}
        onRetry={() => void query.refetch()}
        isEmpty={query.isSuccess && nodes.length === 0}
        emptyTitle={t("nodes.empty")}
        emptyDescription={t("nodes.emptyDescription")}
        emptyIcon={<Server aria-hidden="true" />}
      >
        <DataTable
          columns={columns}
          data={nodes}
          isLoading={query.isPending}
          getRowId={(node) => node.name}
        />
      </AsyncState>
    </div>
  );
}
