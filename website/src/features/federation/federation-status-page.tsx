import { useMemo, useState } from "react";
import { Link, useRouteContext } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { Activity, GitBranch, RotateCcw, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AsyncState } from "@/components/shared/async-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable } from "@/components/shared/data-table";
import { CollectionSummary } from "@/components/shared/collection-summary";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { StatusBadge, type StatusVariant } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useVhosts } from "@/domains/admin/vhosts/vhost-query";
import {
  useFederationLinks,
  useRestartFederationLinkMutation,
} from "@/domains/extensions/federation/federation-query";
import {
  sanitizeFederationUri,
  type FederationLinkResponse,
} from "@/domains/extensions/federation/federation-schema";

function statusVariant(status: string): StatusVariant {
  if (status === "running") return "success";
  if (status === "error" || status === "shutdown") return "error";
  if (status === "starting") return "info";
  if (status === "stopped") return "warning";
  return "unknown";
}

export function FederationStatusPage() {
  const { t } = useTranslation();
  const { apiClient, auth } = useRouteContext({ from: "__root__" });
  const [selectedVhost, setSelectedVhost] = useState("all");
  const [linkToRestart, setLinkToRestart] = useState<FederationLinkResponse | null>(null);
  const vhosts = useVhosts(apiClient);
  const links = useFederationLinks(apiClient, selectedVhost);
  const restart = useRestartFederationLinkMutation(apiClient);
  const canManage =
    auth.user?.tags.some((tag) => tag === "administrator" || tag === "policymaker") ?? false;

  const columns = useMemo<ColumnDef<FederationLinkResponse>[]>(
    () => [
      { accessorKey: "upstream", header: t("federation.upstream") },
      {
        accessorKey: "status",
        header: t("federation.status"),
        cell: ({ row }) => (
          <StatusBadge variant={statusVariant(row.original.status)}>
            {row.original.status}
          </StatusBadge>
        ),
      },
      {
        accessorKey: "error",
        header: t("federation.lastError"),
        meta: { wrap: "break", className: "min-w-[10rem] max-w-[12rem]" },
        cell: ({ row }) =>
          row.original.error ? (
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={t("federation.errorDetailsFor", { upstream: row.original.upstream })}
                  className="max-w-[10rem] text-left text-sm text-destructive decoration-dotted underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="line-clamp-2 break-words">{row.original.error}</span>
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                side="right"
                aria-label={t("federation.errorDetailsFor", { upstream: row.original.upstream })}
                className="max-w-[calc(100vw-2rem)] break-words"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t("federation.lastError")}
                </p>
                <p className="text-sm leading-5 text-destructive">{row.original.error}</p>
              </PopoverContent>
            </Popover>
          ) : (
            "—"
          ),
      },
      {
        accessorKey: "uri",
        header: t("federation.uri"),
        cell: ({ row }) => (
          <span className="font-mono text-xs">{sanitizeFederationUri(row.original.uri)}</span>
        ),
      },
      {
        id: "destination",
        header: t("federation.destination"),
        cell: ({ row }) => {
          const name =
            row.original.type === "exchange" ? row.original.exchange : row.original.queue;
          return (
            <span className="flex items-center gap-2">
              {name ?? "—"}
              {row.original.type ? <Badge variant="outline">{row.original.type}</Badge> : null}
            </span>
          );
        },
      },
      { accessorKey: "vhost", header: t("federation.vhost") },
      { accessorKey: "node", header: t("federation.node") },
      {
        id: "actions",
        header: t("common.actions"),
        cell: ({ row }) =>
          canManage ? (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`${t("federation.restartLink")} ${row.original.upstream}`}
              onClick={() => setLinkToRestart(row.original)}
            >
              <RotateCcw aria-hidden="true" />
            </Button>
          ) : null,
      },
    ],
    [canManage, t],
  );

  return (
    <div className="space-y-4">
      <PageToolbar
        ariaLabel={t("federation.vhostFilter")}
        primary={
          <Select value={selectedVhost} onValueChange={setSelectedVhost}>
            <SelectTrigger aria-label={t("federation.vhost")} className="min-w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("definitions.allVhosts")}</SelectItem>
              {vhosts.data?.map(({ name }) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        secondary={
          canManage ? (
            <Button asChild variant="outline">
              <Link to="/extensions/federation/upstreams">{t("federation.upstreams")}</Link>
            </Button>
          ) : undefined
        }
      />
      {links.data ? (
        <CollectionSummary
          label={t("common.summary")}
          items={[
            {
              label: t("federation.statusTitle"),
              value: links.data.length,
              detail: t("common.total"),
              icon: <GitBranch aria-hidden="true" />,
            },
            {
              label: t("common.active"),
              value: links.data.filter((link) => link.status === "running").length,
              tone: "positive",
              icon: <Activity aria-hidden="true" />,
            },
            {
              label: t("common.attention"),
              value: links.data.filter((link) => link.status !== "running").length,
              tone: links.data.some((link) => link.status !== "running") ? "warning" : "neutral",
              icon: <TriangleAlert aria-hidden="true" />,
            },
          ]}
        />
      ) : null}
      <AsyncState
        isPending={links.isPending}
        isError={links.isError}
        error={links.error}
        onRetry={() => links.refetch()}
        isEmpty={!links.isPending && links.data?.length === 0}
        emptyTitle={t("federation.emptyLinks")}
        emptyDescription={t("federation.emptyLinksDescription")}
        emptyIcon={<GitBranch aria-hidden="true" />}
      >
        <DataTable
          ariaLabel={t("federation.statusTitle")}
          columns={columns}
          data={links.data ?? []}
          getRowId={(link) => `${link.vhost}:${link.id}:${link.node}`}
        />
      </AsyncState>
      <ConfirmDialog
        open={linkToRestart !== null}
        onOpenChange={(open) => !open && setLinkToRestart(null)}
        title={t("federation.restartLink")}
        description={t("federation.restartConfirm", {
          upstream: linkToRestart?.upstream,
          node: linkToRestart?.node,
        })}
        confirmText={t("federation.restart")}
        isConfirming={restart.isPending}
        error={restart.error}
        onConfirm={() =>
          linkToRestart &&
          restart.mutate(
            { vhost: linkToRestart.vhost, id: linkToRestart.id, node: linkToRestart.node },
            { onSuccess: () => setLinkToRestart(null) },
          )
        }
      />
    </div>
  );
}
