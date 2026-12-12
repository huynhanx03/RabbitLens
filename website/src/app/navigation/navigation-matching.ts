import type { ActiveNavigationMatch, NavigationGroup } from "./navigation-types";

export function findActiveNavigationMatch(
  groups: NavigationGroup[],
  currentPath: string,
): ActiveNavigationMatch | undefined {
  return groups
    .flatMap((group) =>
      group.items.flatMap((item) => [
        {
          group,
          item,
          child: undefined,
          to: item.to,
          labelKey: item.labelKey,
          descriptionKey: item.descriptionKey,
        },
        ...(item.children ?? []).map((child) => ({
          group,
          item,
          child,
          to: child.to,
          labelKey: child.labelKey,
          descriptionKey: child.descriptionKey,
        })),
      ]),
    )
    .filter(({ to }) =>
      to === "/" ? currentPath === "/" : currentPath === to || currentPath.startsWith(`${to}/`),
    )
    .sort(
      (left, right) =>
        right.to.length - left.to.length ||
        Number(Boolean(right.child)) - Number(Boolean(left.child)),
    )[0];
}
