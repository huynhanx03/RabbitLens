import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useRouteContext } from "@tanstack/react-router";
import { Boxes, GitBranch, ShieldCheck } from "lucide-react";
import type { SortingState } from "@tanstack/react-table";

import { CollectionSummary } from "@/components/shared/collection-summary";
import { DataTable } from "@/components/shared/data-table";
import { FilterBar } from "@/components/shared/filter-bar";
import { PageToolbar } from "@/components/shared/page-toolbar";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { Button } from "@/components/ui/button";
import { createExchangeColumns } from "./exchange-columns";
import { createExchangeViewModel, type ExchangeViewModel } from "./exchange-view-model";
import { getExchanges } from "@/domains/exchanges/exchange-api";
import { exchangeKeys } from "@/domains/exchanges/exchange-query";
import { createPollingInterval } from "@/api/polling";
import { PRODUCT_DEFAULTS } from "@/config/defaults";
import { CreateExchangeDialog } from "./create-exchange-dialog";
import type { ResourceListSearch } from "@/api/pagination-schema";
import { overviewQueryOptions } from "@/domains/overview/overview-query";
import { resolveStatisticsMode, getStatisticsSelectors } from "@/api/statistics-capabilities";
import { Route } from "@/app/routes/_authenticated/exchanges/index";

type ExchangeListPageProps = {
  search: ResourceListSearch;
};

function getExchangeRouteName(exchange: ExchangeViewModel): string {
  return exchange.name === "(AMQP default)" ? "_default_" : exchange.name;
}

export function ExchangeListPage({ search }: ExchangeListPageProps) {
  const { t } = useTranslation();
  const context = useRouteContext({ from: "__root__" });
  const navigate = useNavigate({ from: Route.fullPath });
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const overviewQuery = useQuery(overviewQueryOptions(context.apiClient, () => true));
  const statsMode = resolveStatisticsMode(overviewQuery.data);
  const statsCapabilities = getStatisticsSelectors(statsMode);

  const { data, isLoading } = useQuery({
    queryKey: exchangeKeys.list(search),
    queryFn: ({ signal }) => getExchanges(context.apiClient, search, signal),
    refetchInterval: createPollingInterval(PRODUCT_DEFAULTS.polling.heavyListsMs),
  });

  const columns = useMemo(() => createExchangeColumns(t), [t]);

  const rows = useMemo<ExchangeViewModel[]>(
    () => data?.items.map(createExchangeViewModel) ?? [],
    [data],
  );

  const updateSearch = (updates: Partial<ResourceListSearch>) => {
    navigate({ search: (previous) => ({ ...previous, ...updates }) });
  };

  const sorting: SortingState = search.sort ? [{ id: search.sort, desc: search.sortReverse }] : [];

  return (
    <div className="space-y-4">
      <PageToolbar
        ariaLabel={t("exchanges.title")}
        primary={
          <FilterBar
            name={search.name}
            useRegex={search.useRegex}
            onSubmit={(name, useRegex) => updateSearch({ name, useRegex, page: 1 })}
          />
        }
        secondary={
          <Button onClick={() => setCreateDialogOpen(true)}>{t("common.add")} Exchange</Button>
        }
      />

      <CreateExchangeDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} vhost="/" />

      {data ? (
        <CollectionSummary
          label={t("common.summary")}
          items={[
            {
              label: t("exchanges.title"),
              value: data.total_count,
              detail: t("common.total"),
              icon: <Boxes aria-hidden="true" />,
            },
            {
              label: t("exchanges.durable"),
              value: rows.filter((exchange) => exchange.durable).length,
              detail: t("common.currentPage"),
              tone: "positive",
              icon: <ShieldCheck aria-hidden="true" />,
            },
            {
              label: t("exchanges.type"),
              value: new Set(rows.map((exchange) => exchange.type)).size,
              detail: t("common.currentPage"),
              icon: <GitBranch aria-hidden="true" />,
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
          publishInRate: statsCapabilities.canShowRates,
          publishOutRate: statsCapabilities.canShowRates,
        }}
        onSortingChange={(next) => {
          const col = next[0];
          if (col) {
            updateSearch({ sort: col.id, sortReverse: col.desc, page: 1 });
          } else {
            updateSearch({ sort: undefined, sortReverse: false });
          }
        }}
        onRowClick={(row) => {
          navigate({
            to: "/exchanges/$vhost/$name",
            params: { vhost: row.vhost, name: getExchangeRouteName(row) },
          });
        }}
        rowNavigationColumnId="name"
        renderRowNavigationLink={(row, content, props) => (
          <Link
            to="/exchanges/$vhost/$name"
            params={{ vhost: row.vhost, name: getExchangeRouteName(row) }}
            className="max-w-full rounded-sm underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            {...props}
          >
            {content}
          </Link>
        )}
        // Composite key since names can overlap across vhosts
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
