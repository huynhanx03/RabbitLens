import { useQuery } from "@tanstack/react-query";
import { Outlet, useLocation, useNavigate, useRouteContext } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { AppSidebar } from "@/app/layout/app-sidebar";
import { AppTopbar } from "@/app/layout/app-topbar";
import { buildNavigation } from "@/app/navigation/navigation-registry";
import { findActiveNavigationMatch } from "@/app/navigation/navigation-matching";
import { AppStatusAnnouncer } from "@/components/shared/app-status-announcer";
import { ConnectivityBanner } from "@/components/shared/connectivity-banner";
import { PageHeading } from "@/components/shared/page-heading";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { extensionsQueryOptions } from "@/domains/extensions/extension-query";

export function AppShell() {
  const { t } = useTranslation();
  const context = useRouteContext({ from: "__root__" });
  const navigate = useNavigate();
  const currentPath = useLocation({ select: (location) => location.pathname });
  const extensionsQuery = useQuery(extensionsQueryOptions(context.apiClient));

  if (extensionsQuery.isPending) {
    return <div className="p-8 text-center">{t("common.loading")}</div>;
  }

  const userTags = context.auth.user?.tags ?? [];
  const groups = buildNavigation({
    userTags,
    extensions: extensionsQuery.data ?? [],
  });
  const currentNavigation = findActiveNavigationMatch(groups, currentPath);
  const currentPage = currentNavigation?.to === currentPath ? currentNavigation : undefined;
  const handleLogout = () => {
    context.auth.logout();
    window.setTimeout(() => {
      void navigate({ to: "/login", search: {}, replace: true });
    }, 0);
  };

  return (
    <>
      <a
        href="#main-content"
        className="sr-only fixed left-3 top-3 z-50 rounded-lg bg-background px-3 py-2 shadow-md focus:not-sr-only"
      >
        {t("accessibility.skipToMain")}
      </a>
      <SidebarProvider>
        <AppSidebar groups={groups} currentPath={currentPath} />
        <SidebarInset id="main-content" className="rl-app-shell min-w-0 bg-background">
          <AppTopbar
            groups={groups}
            userName={context.auth.user?.name ?? ""}
            onLogout={handleLogout}
          />
          <ConnectivityBanner />
          {extensionsQuery.isError ? (
            <div
              role="alert"
              aria-busy={extensionsQuery.isFetching}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-destructive/20 bg-destructive/5 px-4 py-2.5"
            >
              <p className="text-sm text-foreground">{t("errors.extensionsUnavailable")}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={extensionsQuery.isFetching}
                onClick={() => void extensionsQuery.refetch()}
              >
                {t("common.retry")}
              </Button>
            </div>
          ) : null}
          <div className="min-w-0 flex-1 px-(--page-gutter) py-5 md:py-6">
            {currentPage ? (
              <PageHeading
                icon={currentPage.item.icon}
                eyebrow={t(currentPage.group.labelKey)}
                title={t(currentPage.labelKey)}
                description={currentPage.descriptionKey ? t(currentPage.descriptionKey) : undefined}
              />
            ) : currentNavigation ? null : (
              <h1 className="sr-only">{t("common.appName")}</h1>
            )}
            <Outlet />
          </div>
        </SidebarInset>
      </SidebarProvider>
      <AppStatusAnnouncer />
    </>
  );
}
