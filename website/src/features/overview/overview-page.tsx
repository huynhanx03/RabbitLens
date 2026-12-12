import { useId, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { AsyncState } from "@/components/shared/async-state";
import { StatisticsAvailability } from "@/components/shared/statistics-availability";
import { StatusBadge } from "@/components/shared/status-badge";
import { nodesListQueryOptions } from "@/domains/nodes/nodes-query";
import { overviewQueryOptions } from "@/domains/overview/overview-query";
import { createOverviewViewModel } from "@/domains/overview/overview-view-model";
import { cn } from "@/lib/utils";

type OverviewStatProps = {
  label: string;
  value: number | null;
  formattedValue?: string;
  unit?: string;
  unavailable: boolean;
  unavailableLabel: string;
  description?: string;
  visibleDescription?: boolean;
  tone?: "normal" | "success" | "warning" | "critical";
  compact?: boolean;
  className?: string;
};

type OverviewStatDefinition = Pick<
  OverviewStatProps,
  | "label"
  | "value"
  | "formattedValue"
  | "unit"
  | "unavailable"
  | "description"
  | "visibleDescription"
  | "tone"
> & { id: string };
type OverviewStatDetails = Omit<OverviewStatDefinition, "unavailable">;

function OverviewStat({
  label,
  value,
  formattedValue,
  unit,
  unavailable,
  unavailableLabel,
  description,
  visibleDescription = false,
  tone = "normal",
  compact = false,
  className,
}: OverviewStatProps) {
  const labelId = useId();
  const descriptionId = useId();
  const isUnavailable = unavailable || value === null;
  const valueTone = {
    normal: "text-foreground",
    success: "text-status-success",
    warning: "text-status-warning",
    critical: "text-status-critical",
  }[tone];

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      aria-describedby={!isUnavailable && description ? descriptionId : undefined}
      className={cn(
        "min-w-0 px-4 py-3",
        compact && "flex items-center justify-between gap-3",
        className,
      )}
    >
      <div
        id={labelId}
        className={cn(
          "min-w-0 text-sm leading-5 text-muted-foreground",
          compact && "truncate text-xs",
        )}
      >
        {label}
      </div>
      <div
        className={cn(
          "mt-1 flex items-baseline gap-2 font-semibold tabular-nums tracking-tight",
          compact ? "mt-0 shrink-0 text-sm" : "text-2xl",
          isUnavailable ? "text-sm text-muted-foreground" : valueTone,
        )}
      >
        {isUnavailable ? (
          unavailableLabel
        ) : (
          <>
            {formattedValue ?? value}
            {unit ? (
              <span className="text-xs font-medium text-muted-foreground"> {unit}</span>
            ) : null}
          </>
        )}
      </div>
      {!isUnavailable && description ? (
        <span
          id={descriptionId}
          className={
            visibleDescription ? "mt-1 block text-xs leading-4 text-muted-foreground" : "sr-only"
          }
        >
          {description}
        </span>
      ) : null}
    </div>
  );
}

function OverviewRate({
  stat,
  maxRate,
  unavailableLabel,
}: {
  stat: OverviewStatDefinition;
  maxRate: number;
  unavailableLabel: string;
}) {
  const labelId = useId();
  const fillPercent =
    stat.value === null || maxRate === 0
      ? 0
      : Math.max(0, Math.min(100, (stat.value / maxRate) * 100));

  return (
    <div role="group" aria-labelledby={labelId} className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <span id={labelId} className="min-w-0 text-sm text-muted-foreground">
          {stat.label}
        </span>
        <span className="shrink-0 text-sm font-semibold tabular-nums tracking-tight text-foreground">
          {stat.value === null ? (
            <span className="font-normal text-muted-foreground">{unavailableLabel}</span>
          ) : (
            <>
              {stat.formattedValue ?? stat.value}
              <span className="text-xs font-medium text-muted-foreground"> {stat.unit}</span>
            </>
          )}
        </span>
      </div>
      {stat.value !== null ? (
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${fillPercent}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

function canSeeNodes(tags: readonly string[] | undefined): boolean {
  return tags?.includes("administrator") === true || tags?.includes("monitoring") === true;
}

export function OverviewPage() {
  const { t, i18n } = useTranslation();
  const clusterHealthTitleId = useId();
  const messageRatesTitleId = useId();
  const context = useRouteContext({ from: "__root__" });
  const rateFormatter = useMemo(
    () =>
      new Intl.NumberFormat(i18n.resolvedLanguage || i18n.language, { maximumFractionDigits: 1 }),
    [i18n.language, i18n.resolvedLanguage],
  );
  const showNodeHealth = canSeeNodes(context.auth?.user?.tags);
  const overviewQuery = useQuery(overviewQueryOptions(context.apiClient, () => true));
  const nodesQuery = useQuery({
    ...nodesListQueryOptions(context.apiClient, () => showNodeHealth),
    enabled: showNodeHealth,
  });
  const viewModel = useMemo(
    () =>
      overviewQuery.data ? createOverviewViewModel(overviewQuery.data, nodesQuery.data) : null,
    [nodesQuery.data, overviewQuery.data],
  );
  const isNodeHealthKnown = showNodeHealth && nodesQuery.isSuccess;
  const hasNodeIssue = Boolean(
    isNodeHealthKnown &&
    viewModel &&
    (viewModel.nodeHealth.stopped > 0 || viewModel.nodeHealth.alarmed > 0),
  );
  const statisticsLimited = Boolean(
    viewModel &&
    viewModel.statisticsCapabilities.mode !== "basic-rates" &&
    viewModel.statisticsCapabilities.mode !== "detailed-rates",
  );
  const canShowObjectTotals = Boolean(
    viewModel &&
    viewModel.statisticsCapabilities.mode !== "disabled" &&
    viewModel.statisticsCapabilities.mode !== "queue-totals-only",
  );
  const objectTotalStats: OverviewStatDefinition[] = viewModel
    ? [
        {
          id: "connections",
          label: t("overview.connections"),
          value: viewModel.totals.connections,
        },
        { id: "channels", label: t("overview.channels"), value: viewModel.totals.channels },
        { id: "exchanges", label: t("overview.exchanges"), value: viewModel.totals.exchanges },
        { id: "queues", label: t("overview.queues"), value: viewModel.totals.queues },
        { id: "consumers", label: t("overview.consumers"), value: viewModel.totals.consumers },
      ].map((stat) => ({ ...stat, unavailable: !canShowObjectTotals }))
    : [];
  const messageStatDetails: OverviewStatDetails[] = viewModel
    ? [
        {
          id: "messages-ready",
          label: t("overview.messagesReady"),
          value: viewModel.totals.messagesReady,
          visibleDescription: true,
          description:
            viewModel.totals.messagesReady === null
              ? undefined
              : viewModel.totals.messagesReady > 0
                ? t("overview.backlogPresent")
                : t("overview.noBacklog"),
        },
        {
          id: "messages-unacked",
          label: t("overview.messagesUnacked"),
          value: viewModel.totals.messagesUnacked,
          visibleDescription: true,
          description:
            viewModel.totals.messagesUnacked === null
              ? undefined
              : viewModel.totals.messagesUnacked > 0
                ? t("overview.unackedPresent")
                : t("overview.noUnacked"),
        },
        {
          id: "messages-total",
          label: t("overview.messagesTotal"),
          value: viewModel.totals.messagesTotal,
        },
      ]
    : [];
  const messageStats: OverviewStatDefinition[] = messageStatDetails.map((stat) => ({
    ...stat,
    unavailable: Boolean(viewModel && !viewModel.statisticsCapabilities.canShowQueueTotals),
  }));
  const messageRateStats: OverviewStatDefinition[] = viewModel
    ? [
        {
          id: "publish-rate",
          label: t("overview.publishRate"),
          value: viewModel.messageRates.publish,
        },
        {
          id: "deliver-rate",
          label: t("overview.deliverRate"),
          value: viewModel.messageRates.deliver,
        },
        {
          id: "ack-rate",
          label: t("overview.ackRate"),
          value: viewModel.messageRates.ack,
        },
      ].map((stat) => ({
        ...stat,
        formattedValue: stat.value === null ? undefined : rateFormatter.format(stat.value),
        unit: "msg/s",
        unavailable: false,
      }))
    : [];
  const maxMessageRate = Math.max(0, ...messageRateStats.map((stat) => stat.value ?? 0));
  const nodeStatDetails: OverviewStatDetails[] = viewModel
    ? [
        {
          id: "nodes-running",
          label: t("overview.runningNodes"),
          value: viewModel.nodeHealth.running,
          tone: "success",
          description: t("overview.operational"),
        },
        {
          id: "nodes-stopped",
          label: t("overview.stoppedNodes"),
          value: viewModel.nodeHealth.stopped,
          tone: viewModel.nodeHealth.stopped > 0 ? "critical" : "normal",
          description:
            viewModel.nodeHealth.stopped > 0
              ? t("overview.attentionRequired")
              : t("overview.operational"),
        },
        {
          id: "nodes-alarmed",
          label: t("overview.alarmedNodes"),
          value: viewModel.nodeHealth.alarmed,
          tone: viewModel.nodeHealth.alarmed > 0 ? "warning" : "normal",
          description:
            viewModel.nodeHealth.alarmed > 0
              ? t("overview.attentionRequired")
              : t("overview.operational"),
        },
      ]
    : [];
  const nodeStats: OverviewStatDefinition[] = nodeStatDetails.map((stat) => ({
    ...stat,
    unavailable: false,
  }));

  return (
    <div className="space-y-6">
      <AsyncState
        error={overviewQuery.error}
        isError={overviewQuery.isError}
        hasData={overviewQuery.data !== undefined}
        isFetching={!overviewQuery.isPending && overviewQuery.isFetching}
        isPending={overviewQuery.isPending}
        onRetry={() => {
          void overviewQuery.refetch();
        }}
      >
        {viewModel ? (
          <div className="space-y-6">
            <section
              aria-labelledby={clusterHealthTitleId}
              className="rl-panel rl-section-panel overflow-hidden text-card-foreground"
            >
              <div className="rl-section-header flex flex-col justify-between gap-4 border-b px-5 py-4 sm:flex-row sm:items-center">
                <div>
                  <h2 id={clusterHealthTitleId} className="text-base font-semibold leading-5">
                    {t("overview.clusterHealth")}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("overview.clusterHealthDescription")}
                  </p>
                </div>
                <StatusBadge
                  variant={!isNodeHealthKnown ? "unknown" : hasNodeIssue ? "warning" : "success"}
                  className="px-3 py-1 text-sm"
                >
                  {!isNodeHealthKnown
                    ? t("common.unknown")
                    : hasNodeIssue
                      ? t("overview.attentionRequired")
                      : t("overview.operational")}
                </StatusBadge>
              </div>
              <div
                className={cn(
                  "grid gap-6 p-5",
                  showNodeHealth && "lg:grid-cols-[minmax(0,1fr)_14rem]",
                )}
              >
                {showNodeHealth ? (
                  <section aria-labelledby="overview-node-health-title" className="min-w-0">
                    <div className="mb-3">
                      <h3 id="overview-node-health-title" className="text-sm font-semibold">
                        {t("overview.nodeHealth")}
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t("overview.nodeHealthDescription")}
                      </p>
                    </div>
                    <AsyncState
                      error={nodesQuery.error}
                      isError={nodesQuery.isError}
                      hasData={nodesQuery.data !== undefined}
                      isFetching={!nodesQuery.isPending && nodesQuery.isFetching}
                      isPending={nodesQuery.isPending}
                      onRetry={() => void nodesQuery.refetch()}
                    >
                      <div className="grid grid-cols-3 divide-x">
                        {nodeStats.map((stat) => (
                          <OverviewStat
                            key={stat.id}
                            {...stat}
                            unavailableLabel={t("common.unavailable")}
                            className="px-2 py-3 first:pl-0 last:pr-0 sm:px-3 sm:py-0 sm:first:pl-0 sm:last:pr-0"
                          />
                        ))}
                      </div>
                    </AsyncState>
                  </section>
                ) : null}

                <dl
                  className={cn(
                    "grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-4 lg:grid-cols-1 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0",
                    !showNodeHealth && "sm:grid-cols-3",
                  )}
                >
                  <div className="min-w-0 space-y-1">
                    <dt className="text-xs font-medium text-muted-foreground">
                      {t("overview.rabbitmqVersion")}
                    </dt>
                    <dd className="break-words text-sm font-medium text-foreground">
                      {viewModel.rabbitmqVersion}
                    </dd>
                  </div>
                  <div className="min-w-0 space-y-1">
                    <dt className="text-xs font-medium text-muted-foreground">
                      {t("overview.managementVersion")}
                    </dt>
                    <dd className="break-words text-sm font-medium text-foreground">
                      {viewModel.managementVersion}
                    </dd>
                  </div>
                  {!showNodeHealth ? (
                    <div className="min-w-0 space-y-1">
                      <dt className="text-xs font-medium text-muted-foreground">
                        {t("overview.nodes")}
                      </dt>
                      <dd className="text-sm font-medium text-foreground">
                        {viewModel.totals.nodes ?? t("common.unavailable")}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            </section>

            <section aria-labelledby="overview-message-totals-title" className="space-y-3">
              <div>
                <h2 id="overview-message-totals-title" className="text-sm font-semibold leading-5">
                  {t("overview.messageTotals")}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("overview.messageTotalsDescription")}
                </p>
              </div>
              {statisticsLimited ? (
                <StatisticsAvailability
                  reason={viewModel.statisticsCapabilities.availabilityReason}
                />
              ) : null}
              <div
                data-testid="overview-message-totals-grid"
                className="overflow-hidden rounded-xl border bg-card"
              >
                <div
                  className={cn(
                    "grid divide-y",
                    viewModel.statisticsCapabilities.canShowRates &&
                      "lg:grid-cols-[1.2fr_1fr] lg:divide-x lg:divide-y-0",
                  )}
                >
                  <div className="grid grid-cols-1 divide-y sm:grid-cols-[1.15fr_1fr_1fr] sm:divide-x sm:divide-y-0">
                    {messageStats.map((stat) => (
                      <OverviewStat
                        key={stat.id}
                        {...stat}
                        unavailableLabel={t("common.unavailable")}
                        className={cn(
                          "sm:flex sm:flex-col sm:justify-center",
                          stat.id === "messages-ready" && "bg-primary/5",
                        )}
                      />
                    ))}
                  </div>
                  {viewModel.statisticsCapabilities.canShowRates ? (
                    <div
                      role="group"
                      aria-labelledby={messageRatesTitleId}
                      className="min-w-0 space-y-4 px-4 py-4 sm:px-5"
                    >
                      <div>
                        <h3 id={messageRatesTitleId} className="text-sm font-semibold">
                          {t("overview.messageRates")}
                        </h3>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          {t("overview.messageRatesDescription")}
                        </p>
                      </div>
                      <div className="space-y-4">
                        {messageRateStats.map((stat) => (
                          <OverviewRate
                            key={stat.id}
                            stat={stat}
                            maxRate={maxMessageRate}
                            unavailableLabel={t("common.unavailable")}
                          />
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </section>

            <section aria-labelledby="overview-object-totals" className="space-y-3">
              <div>
                <h2 id="overview-object-totals" className="text-sm font-semibold leading-5">
                  {t("overview.objectTotals")}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("overview.objectTotalsDescription")}
                </p>
              </div>
              <div
                data-testid="overview-object-totals-grid"
                className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3 lg:grid-cols-5"
              >
                {objectTotalStats.map((stat, index) => (
                  <OverviewStat
                    key={stat.id}
                    {...stat}
                    unavailableLabel={t("common.unavailable")}
                    className={cn(
                      "bg-muted/40 px-3 py-2",
                      index === objectTotalStats.length - 1 && "col-span-2 lg:col-span-1",
                    )}
                    compact
                  />
                ))}
              </div>
            </section>
          </div>
        ) : null}
      </AsyncState>
    </div>
  );
}
