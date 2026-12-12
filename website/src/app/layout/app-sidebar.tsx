import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import type { NavigationGroup } from "@/app/navigation/navigation-types";
import { findActiveNavigationMatch } from "@/app/navigation/navigation-matching";
import { AppBrand } from "./app-brand";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type AppSidebarProps = {
  groups: NavigationGroup[];
  currentPath: string;
};

function isActivePath(currentPath: string, destination: string): boolean {
  return destination === "/"
    ? currentPath === "/"
    : currentPath === destination || currentPath.startsWith(`${destination}/`);
}

export function AppSidebar({ groups, currentPath }: AppSidebarProps) {
  const { t } = useTranslation();
  const { isMobile, setOpenMobile } = useSidebar();
  const activeNavigation = findActiveNavigationMatch(groups, currentPath);
  const [navigationContent, setNavigationContent] = useState<HTMLDivElement | null>(null);
  const [navigationScroll, setNavigationScroll] = useState({
    canScrollUp: false,
    canScrollDown: false,
  });
  const setNavigationContentRef = useCallback((node: HTMLDivElement | null) => {
    setNavigationContent(node);
  }, []);

  useEffect(() => {
    const content = navigationContent;
    if (!content) return;

    const updateScrollState = () => {
      const maxScroll = content.scrollHeight - content.clientHeight;
      const next = {
        canScrollUp: content.scrollTop > 1,
        canScrollDown: maxScroll > 1 && content.scrollTop < maxScroll - 1,
      };
      setNavigationScroll((current) =>
        current.canScrollUp === next.canScrollUp && current.canScrollDown === next.canScrollDown
          ? current
          : next,
      );
    };

    updateScrollState();
    content.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);

    const resizeObserver =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateScrollState);
    resizeObserver?.observe(content);

    const mutationObserver = new MutationObserver(updateScrollState);
    mutationObserver.observe(content, { childList: true, characterData: true, subtree: true });

    return () => {
      content.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
      resizeObserver?.disconnect();
      mutationObserver.disconnect();
    };
  }, [navigationContent]);

  useEffect(() => {
    const content = navigationContent;
    const activeLink = content?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!content || !activeLink) return;

    const contentBounds = content.getBoundingClientRect();
    const activeGroup = activeLink.closest<HTMLElement>('[data-sidebar="group"]');
    const groupLabel = activeGroup?.querySelector<HTMLElement>('[data-sidebar="group-label"]');
    const groupLabelBounds = groupLabel?.getBoundingClientRect();
    const linkBounds = activeLink.getBoundingClientRect();
    const inset = 12;
    if (groupLabelBounds) {
      content.scrollTop += groupLabelBounds.top - (contentBounds.top + inset);
    } else if (linkBounds.top < contentBounds.top + inset) {
      content.scrollTop -= contentBounds.top + inset - linkBounds.top;
    } else if (linkBounds.bottom > contentBounds.bottom - inset) {
      content.scrollTop += linkBounds.bottom - (contentBounds.bottom - inset);
    }
  }, [currentPath, navigationContent]);

  const scrollNavigation = (direction: -1 | 1) => {
    const content = navigationContent;
    if (!content) return;

    content.scrollTop =
      direction < 0
        ? 0
        : Math.min(content.scrollTop + content.clientHeight * 0.75, content.scrollHeight);
  };

  return (
    <Sidebar collapsible="offcanvas" className="rl-sidebar">
      <nav
        id="primary-navigation"
        aria-label={t("accessibility.primaryNavigation")}
        className="flex min-h-0 flex-1 flex-col"
      >
        <SidebarHeader className="h-(--topbar-height) flex-row items-center justify-between border-b border-sidebar-border px-3">
          <Link
            to="/"
            className="rounded-xl outline-none transition-transform duration-200 hover:scale-[1.01] focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            aria-label={t("common.appName")}
          >
            <AppBrand />
          </Link>
          {isMobile ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("common.closeNavigation")}
              onClick={() => setOpenMobile(false)}
            >
              <X aria-hidden="true" />
            </Button>
          ) : null}
        </SidebarHeader>

        <SidebarContent ref={setNavigationContentRef} className="gap-3 px-2 py-3">
          {groups.map((group) => (
            <SidebarGroup key={group.id} className="p-0">
              <SidebarGroupLabel
                className={cn(
                  activeNavigation?.group.id === group.id && "sticky top-0 z-10 bg-sidebar",
                  "px-2 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/90",
                )}
              >
                {t(group.labelKey)}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1.5">
                  {group.items.map((item) => {
                    const label = t(item.labelKey);
                    const childStates =
                      item.children?.map((child) => ({
                        child,
                        active: isActivePath(currentPath, child.to),
                      })) ?? [];
                    const active = item.children?.length
                      ? false
                      : isActivePath(currentPath, item.to);
                    const Icon = item.icon;

                    return (
                      <SidebarMenuItem key={item.id}>
                        <SidebarMenuButton
                          asChild
                          isActive={active}
                          tooltip={label}
                          className="rl-sidebar-item h-9 rounded-xl px-2.5 font-medium"
                        >
                          <Link
                            to={item.to as never}
                            aria-current={active ? "page" : undefined}
                            onClick={() => {
                              if (isMobile) setOpenMobile(false);
                            }}
                          >
                            <Icon aria-hidden="true" />
                            <span>{label}</span>
                          </Link>
                        </SidebarMenuButton>
                        {item.children?.length ? (
                          <SidebarMenuSub className="my-1 gap-1.5">
                            {childStates.map(({ child, active: childActive }) => {
                              const childLabel = t(child.labelKey);
                              return (
                                <SidebarMenuSubItem key={child.id}>
                                  <SidebarMenuSubButton asChild isActive={childActive}>
                                    <Link
                                      to={child.to as never}
                                      aria-current={childActive ? "page" : undefined}
                                      onClick={() => {
                                        if (isMobile) setOpenMobile(false);
                                      }}
                                    >
                                      <span>{childLabel}</span>
                                    </Link>
                                  </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                              );
                            })}
                          </SidebarMenuSub>
                        ) : null}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        {navigationScroll.canScrollUp || navigationScroll.canScrollDown ? (
          <div className="flex shrink-0 gap-1 border-t border-sidebar-border px-2 py-1.5 group-data-[collapsible=icon]:hidden">
            {navigationScroll.canScrollUp ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="flex-1"
                aria-label={t("common.backToTop")}
                onClick={() => scrollNavigation(-1)}
              >
                <ChevronUp aria-hidden="true" />
                {t("common.backToTop")}
              </Button>
            ) : null}
            {navigationScroll.canScrollDown ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="flex-1"
                aria-label={t("common.moreNavigation")}
                onClick={() => scrollNavigation(1)}
              >
                {t("common.moreNavigation")}
                <ChevronDown aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        ) : null}
      </nav>
    </Sidebar>
  );
}
