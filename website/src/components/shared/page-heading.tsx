import type { LucideIcon } from "lucide-react";

type PageHeadingProps = {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  description?: string;
};

export function PageHeading({ icon: Icon, eyebrow, title, description }: PageHeadingProps) {
  return (
    <div className="mb-5 flex min-w-0 items-start gap-3">
      <div
        aria-hidden="true"
        className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/15 bg-primary/8 text-primary sm:size-10"
      >
        <Icon className="size-[1.125rem]" strokeWidth={1.9} />
      </div>
      <div className="min-w-0">
        <p className="mb-1 text-[0.625rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {eyebrow}
        </p>
        <h1 className="text-[1.5rem] font-semibold leading-7 tracking-tight text-foreground sm:text-[1.625rem] sm:leading-8">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-3xl text-[0.8125rem] leading-5 text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
    </div>
  );
}
