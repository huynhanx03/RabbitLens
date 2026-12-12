import type { ComponentProps, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ResponsiveDataViewportProps = Omit<ComponentProps<"div">, "children"> & {
  children: ReactNode;
};

export function ResponsiveDataViewport({
  children,
  className,
  ...props
}: ResponsiveDataViewportProps) {
  const { t } = useTranslation();
  const viewportRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const updateScrollControls = () => {
      const maxScroll = viewport.scrollWidth - viewport.clientWidth;
      setCanScrollLeft(viewport.scrollLeft > 1);
      setCanScrollRight(maxScroll > 1 && viewport.scrollLeft < maxScroll - 1);
    };

    updateScrollControls();
    viewport.addEventListener("scroll", updateScrollControls, { passive: true });
    window.addEventListener("resize", updateScrollControls);

    const resizeObserver =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateScrollControls);
    resizeObserver?.observe(viewport);
    if (viewport.firstElementChild) resizeObserver?.observe(viewport.firstElementChild);

    return () => {
      viewport.removeEventListener("scroll", updateScrollControls);
      window.removeEventListener("resize", updateScrollControls);
      resizeObserver?.disconnect();
    };
  }, []);

  const scrollByViewport = (direction: -1 | 1) => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const step = Math.max(viewport.clientWidth * 0.75, 160);
    viewport.scrollLeft = Math.max(
      0,
      Math.min(viewport.scrollLeft + step * direction, viewport.scrollWidth - viewport.clientWidth),
    );
    setCanScrollLeft(viewport.scrollLeft > 1);
    setCanScrollRight(viewport.scrollLeft < viewport.scrollWidth - viewport.clientWidth - 1);
  };

  return (
    <div className={cn("w-full overflow-hidden", className)}>
      <div
        ref={viewportRef}
        className="relative w-full overflow-x-auto focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring focus-visible:outline-none"
        {...props}
      >
        <div className="min-w-full">{children}</div>
      </div>
      {canScrollLeft || canScrollRight ? (
        <div className="flex items-center justify-between gap-2 border-t bg-muted/40 px-3 py-1.5">
          <span className="text-xs text-muted-foreground">{t("common.scrollForMoreColumns")}</span>
          <div className="flex items-center gap-1">
            {canScrollLeft ? (
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label={t("common.scrollTableLeft")}
                onClick={() => scrollByViewport(-1)}
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
            ) : null}
            {canScrollRight ? (
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label={t("common.scrollTableRight")}
                onClick={() => scrollByViewport(1)}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
