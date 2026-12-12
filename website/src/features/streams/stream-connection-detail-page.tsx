import { useQuery } from "@tanstack/react-query";
import { Link, useRouteContext } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AmqpValue } from "@/components/shared/amqp-value";
import { AsyncState } from "@/components/shared/async-state";
import { DetailGrid } from "@/components/shared/detail-grid";
import { DetailPageHeader } from "@/components/shared/detail-page-header";
import { SectionCard } from "@/components/shared/section-card";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  streamConnectionDetailQueryOptions,
  streamConsumerQueryOptions,
  streamPublisherQueryOptions,
} from "@/domains/extensions/streams/stream-query";
import { StreamPublisherTable } from "@/domains/extensions/streams/stream-publisher-table";

type Props = { vhost: string; name: string };

export function StreamConnectionDetailPage({ vhost, name }: Props) {
  const { t } = useTranslation();
  const context = useRouteContext({ from: "__root__" });
  const connection = useQuery(streamConnectionDetailQueryOptions(context.apiClient, vhost, name));
  const publishers = useQuery(streamPublisherQueryOptions(context.apiClient, vhost, name));
  const consumers = useQuery(streamConsumerQueryOptions(context.apiClient, vhost, name));

  return (
    <div className="space-y-4">
      <DetailPageHeader
        backAction={
          <Link
            to="/extensions/streams/connections"
            search={{ page: 1, pageSize: 100, name: "", useRegex: false, sortReverse: false }}
            aria-label={t("common.back")}
            className="inline-flex size-8 items-center justify-center rounded-lg border"
          >
            <ChevronLeft aria-hidden="true" />
          </Link>
        }
        title={name}
        description={t("streams.connectionDetail")}
        status={
          connection.data?.state ? (
            <StatusBadge variant={connection.data.state === "running" ? "success" : "warning"}>
              {connection.data.state}
            </StatusBadge>
          ) : null
        }
        metadata={[vhost, connection.data?.user, connection.data?.protocol].filter(Boolean)}
      />
      <AsyncState
        isPending={connection.isPending}
        isError={connection.isError}
        hasData={connection.data !== undefined}
        isFetching={connection.isFetching}
        error={connection.error}
        onRetry={() => connection.refetch()}
      >
        {connection.data ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title={t("connections.properties")}>
              <DetailGrid
                unavailableLabel={t("common.unavailable")}
                items={[
                  { label: t("connections.node"), value: connection.data.node },
                  { label: t("connections.user"), value: connection.data.user },
                  { label: t("connections.protocol"), value: connection.data.protocol },
                  { label: t("connections.state"), value: connection.data.state },
                  {
                    label: t("connections.ssl"),
                    value:
                      connection.data.ssl === undefined
                        ? undefined
                        : t(
                            connection.data.ssl
                              ? "connections.tlsEnabled"
                              : "connections.tlsDisabled",
                          ),
                  },
                  { label: t("streams.connectedAt"), value: connection.data.connected_at },
                ]}
              />
            </SectionCard>
            <SectionCard title={t("streams.clientProperties")}>
              <AsyncState
                isEmpty={Object.keys(connection.data.client_properties ?? {}).length === 0}
                emptyTitle={t("streams.noClientProperties")}
              >
                <AmqpValue value={connection.data.client_properties ?? {}} />
              </AsyncState>
            </SectionCard>
          </div>
        ) : null}
      </AsyncState>
      <SectionCard title={t("streams.publishers")}>
        <AsyncState
          isPending={publishers.isPending}
          isError={publishers.isError}
          hasData={publishers.data !== undefined}
          isEmpty={!publishers.isPending && !publishers.isError && publishers.data?.length === 0}
          emptyTitle={t("streams.noPublishers")}
          error={publishers.error}
          onRetry={() => publishers.refetch()}
        >
          <StreamPublisherTable publishers={publishers.data ?? []} />
        </AsyncState>
      </SectionCard>
      <SectionCard title={t("streams.consumers")}>
        <AsyncState
          isPending={consumers.isPending}
          isError={consumers.isError}
          hasData={consumers.data !== undefined}
          isEmpty={!consumers.isPending && !consumers.isError && consumers.data?.length === 0}
          emptyTitle={t("streams.noConsumers")}
          error={consumers.error}
          onRetry={() => consumers.refetch()}
        >
          <div className="grid gap-3 md:grid-cols-2">
            {(consumers.data ?? []).map((consumer, index) => {
              const reference = consumer.reference ?? consumer.consumer_id;
              const title =
                typeof reference === "string" || typeof reference === "number"
                  ? String(reference)
                  : t("streams.consumerNumber", { number: index + 1 });
              const properties = Object.entries(consumer);

              return (
                <article key={`${title}-${index}`} className="min-w-0 rounded-lg border p-3">
                  <h3 className="text-sm font-medium">{title}</h3>
                  {properties.length > 0 ? (
                    <dl className="mt-2 divide-y">
                      {properties.map(([key, value]) => (
                        <div
                          key={key}
                          className="grid min-w-0 gap-1 py-2 sm:grid-cols-[minmax(7rem,0.7fr)_minmax(0,1.3fr)] sm:gap-3"
                        >
                          <dt className="text-xs text-muted-foreground">{key}</dt>
                          <dd className="min-w-0 break-words">
                            <AmqpValue value={value} />
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {t("streams.consumerPropertiesUnavailable")}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </AsyncState>
      </SectionCard>
    </div>
  );
}
