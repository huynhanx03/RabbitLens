import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useRouteContext } from "@tanstack/react-router";
import { Boxes, Inbox, Users } from "lucide-react";
import type { SortingState } from "@tanstack/react-table";

import { CollectionSummary } from "@/components/shared/collection-summary";
import { DataTable } from "@/components/shared/data-table";
import { FilterBar } from "@/components/shared/filter-bar";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { Button } from "@/components/ui/button";
import { createQueueColumns } from "./queue-columns";
import { createQueueViewModel, type QueueViewModel } from "./queue-view-model";
import { getQueues } from "@/domains/queues/queue-api";
import { queueKeys } from "@/domains/queues/queue-query";
import { createPollingInterval } from "@/api/polling";
import { PRODUCT_DEFAULTS } from "@/config/defaults";
import { CreateQueueDialog } from "./create-queue-dialog";
import type { ResourceListSearch } from "@/api/pagination-schema";
import { overviewQueryOptions } from "@/domains/overview/overview-query";
import { resolveStatisticsMode, getStatisticsSelectors } from "@/api/statistics-capabilities";
import { Route } from "@/app/routes/_authenticated/queues/index";

type QueueListPageProps = {
  search: ResourceListSearch;
};

export function QueueListPage({ search }: QueueListPageProps) {
  const { t } = useTranslation();
  const context = useRouteContext({ from: "__root__" });
  const navigate = useNavigate({ from: Route.fullPath });
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const overviewQuery = useQuery(overviewQueryOptions(context.apiClient, () => true));
  const statsMode = resolveStatisticsMode(overviewQuery.data);
  const statsCapabilities = getStatisticsSelectors(statsMode);

  const { data, isLoading } = useQuery({
    queryKey: queueKeys.list(search),
    queryFn: ({ signal }) => getQueues(context.apiClient, search, signal),
    refetchInterval: createPollingInterval(PRODUCT_DEFAULTS.polling.heavyListsMs),
  });

  const columns = useMemo(() => createQueueColumns(t), [t]);

  const rows = useMemo<QueueViewModel[]>(() => data?.items.map(createQueueViewModel) ?? [], [data]);

  const updateSearch = (updates: Partial<ResourceListSearch>) => {
    navigate({ search: (previous) => ({ ...previous, ...updates }) });
  };

  const sorting: SortingState = search.sort ? [{ id: search.sort, desc: search.sortReverse }] : [];

  return (
    <div className="space-y-4">
      <PageToolbar
        ariaLabel={t("queues.title")}
        primary={
          <FilterBar
            name={search.name}
            useRegex={search.useRegex}
            onSubmit={(name, useRegex) => updateSearch({ name, useRegex, page: 1 })}
          />
        }
        secondary={
          <Button onClick={() => setCreateDialogOpen(true)}>{t("common.add")} Queue</Button>
        }
      />

      <CreateQueueDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} vhost="/" />

      {data ? (
        <CollectionSummary
          label={t("common.summary")}
          density="compact"
          items={[
            {
              label: t("queues.title"),
              value: data.total_count,
              detail: t("common.total"),
              icon: <Boxes aria-hidden="true" />,
            },
            {
              label: t("queues.ready"),
              value: rows.reduce((total, queue) => total + queue.messagesReady, 0),
              detail: t("common.currentPage"),
              tone: "warning",
              icon: <Inbox aria-hidden="true" />,
            },
            {
              label: t("queues.consumers"),
              value: rows.reduce((total, queue) => total + queue.consumers, 0),
              detail: t("common.currentPage"),
              tone: "positive",
              icon: <Users aria-hidden="true" />,
            },
          ]}
        />
      ) : null}

      <DataTable
        columns={columns}
        data={rows}
        isLoading={isLoading}
        sorting={sorting}
        columnVisibility={{
          publishRate: statsCapabilities.canShowRates,
          deliverRate: statsCapabilities.canShowRates,
          ackRate: statsCapabilities.canShowRates,
          messagesReady: statsCapabilities.canShowQueueTotals,
          messagesUnacked: statsCapabilities.canShowQueueTotals,
          messagesTotal: statsCapabilities.canShowQueueTotals,
        }}
        onSortingChange={(next) => {
          const col = next[0];
          if (col) {
            updateSearch({ sort: col.id, sortReverse: col.desc, page: 1 });
          } else {
            updateSearch({ sort: undefined, sortReverse: false });
          }
        }}
        onRowClick={(row) =>
          navigate({
            to: "/queues/$vhost/$name",
            params: { vhost: row.vhost, name: row.name },
          })
        }
        rowNavigationColumnId="name"
        renderRowNavigationLink={(row, content, props) => (
          <Link
            to="/queues/$vhost/$name"
            params={{ vhost: row.vhost, name: row.name }}
            className="max-w-full rounded-sm underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            {...props}
          >
            {content}
          </Link>
        )}
        getRowId={(row) => `${row.vhost}/${row.name}`}
      />

      {data && (
        <PaginationControls
          page={data.page}
          pageCount={data.page_count}
          pageSize={data.page_size}
          filteredCount={data.filtered_count}
          totalCount={data.total_count}
          onPageChange={(page) => updateSearch({ page })}
          onPageSizeChange={(pageSize) => updateSearch({ pageSize, page: 1 })}
        />
      )}
    </div>
  );
}
