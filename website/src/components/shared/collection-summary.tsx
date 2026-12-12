import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type CollectionSummaryItem = {
  label: string;
  value: ReactNode;
  detail?: string;
  icon?: ReactNode;
  tone?: "neutral" | "positive" | "warning" | "critical";
};

type CollectionSummaryProps = {
  label: string;
  items: readonly CollectionSummaryItem[];
  density?: "comfortable" | "compact";
  className?: string;
};

export function CollectionSummary({
  label,
  items,
  density = "comfortable",
  className,
}: CollectionSummaryProps) {
  if (items.length === 0) return null;
  const compact = density === "compact";
  const columns = items.length > 2 ? "sm:grid-cols-2 xl:grid-cols-3" : "sm:grid-cols-2";

  return (
    <section
      role="group"
      aria-label={label}
      className={cn(
        "rl-collection-summary",
        compact ? "flex flex-wrap items-center gap-x-5 gap-y-2" : cn("grid gap-3", columns),
        className,
      )}
    >
      {items.map((item) =>
        compact ? (
          <dl
            key={item.label}
            data-tone={item.tone ?? "neutral"}
            className="rl-collection-stat flex min-w-0 items-baseline gap-1.5 text-sm"
          >
            <dt className="flex items-center gap-1.5 font-medium text-muted-foreground">
              {item.icon ? (
                <span aria-hidden="true" className="inline-flex [&_svg]:size-3.5">
                  {item.icon}
                </span>
              ) : null}
              <span>{item.label}</span>
            </dt>
            <dd className="flex min-w-0 items-baseline gap-1.5 font-semibold leading-5 text-foreground">
              <span className="tabular-nums">{item.value}</span>
              {item.detail ? (
                <span className="text-xs font-normal text-muted-foreground">{item.detail}</span>
              ) : null}
            </dd>
          </dl>
        ) : (
          <dl
            key={item.label}
            data-tone={item.tone ?? "neutral"}
            className="rl-collection-stat min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm"
          >
            <div className="space-y-2">
              <dt className="flex items-center justify-between gap-3 text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
                <span className="truncate">{item.label}</span>
                {item.icon ? (
                  <span aria-hidden="true" className="rl-collection-stat-icon [&_svg]:size-4">
                    {item.icon}
                  </span>
                ) : null}
              </dt>
              <dd className="text-2xl font-semibold leading-none tracking-tight text-foreground">
                {item.value}
                {item.detail ? (
                  <span className="mt-2 block text-xs leading-4 font-normal text-muted-foreground">
                    {item.detail}
                  </span>
                ) : null}
              </dd>
            </div>
          </dl>
        ),
      )}
    </section>
  );
}
