import {
  Boxes,
  Cable,
  Flag,
  Gauge,
  GaugeCircle,
  ListTree,
  Network,
  Radio,
  ScrollText,
  Server,
  ShieldAlert,
  Users,
  Waypoints,
} from "lucide-react";
import { evaluatePermission } from "@/auth/permissions/permission-decision";
import { ADMIN_ACCESS_POLICY } from "@/features/admin/admin-navigation";
import { getAvailableExtensionNavigation } from "@/extensions/extension-registry";
import type { ExtensionDescriptor } from "@/extensions/extension-descriptor";
import type { NavigationGroup, NavigationItem } from "./navigation-types";

const monitorGroup: NavigationGroup = {
  id: "monitor",
  labelKey: "nav.groups.monitor",
  items: [
    {
      id: "overview",
      labelKey: "nav.overview",
      descriptionKey: "overview.description",
      to: "/",
      icon: Gauge,
      keywords: ["dashboard", "cluster", "health"],
    },
    {
      id: "nodes",
      labelKey: "nav.nodes",
      descriptionKey: "nodes.description",
      to: "/nodes",
      icon: Server,
      keywords: ["node", "runtime", "memory"],
    },
  ],
};

const topologyGroup: NavigationGroup = {
  id: "topology",
  labelKey: "nav.groups.topology",
  items: [
    {
      id: "connections",
      labelKey: "nav.connections",
      descriptionKey: "connections.description",
      to: "/connections",
      icon: Cable,
      keywords: ["client", "network", "channel"],
    },
    {
      id: "channels",
      labelKey: "nav.channels",
      descriptionKey: "channels.description",
      to: "/channels",
      icon: Radio,
      keywords: ["channel", "consumer", "prefetch"],
    },
    {
      id: "exchanges",
      labelKey: "nav.exchanges",
      descriptionKey: "exchanges.description",
      to: "/exchanges",
      icon: Waypoints,
      keywords: ["exchange", "routing", "binding"],
    },
    {
      id: "queues",
      labelKey: "nav.queues",
      descriptionKey: "queues.description",
      to: "/queues",
      icon: ListTree,
      keywords: ["queue", "stream", "consumer"],
    },
  ],
};

const administrationGroup: NavigationGroup = {
  id: "administration",
  labelKey: "nav.groups.administration",
  items: [
    {
      id: "vhosts",
      labelKey: "vhosts.title",
      descriptionKey: "vhosts.listDescription",
      to: "/admin/vhosts",
      icon: Network,
      keywords: ["virtual host", "vhost"],
    },
    {
      id: "users",
      labelKey: "users.title",
      descriptionKey: "users.listDescription",
      to: "/admin/users",
      icon: Users,
      keywords: ["user", "permission", "tag"],
    },
    {
      id: "policies",
      labelKey: "policies.title",
      descriptionKey: "policies.pageDescription",
      to: "/admin/policies",
      icon: ScrollText,
      keywords: ["policy", "operator policy"],
    },
    {
      id: "limits",
      labelKey: "limits.title",
      descriptionKey: "limits.description",
      to: "/admin/limits",
      icon: GaugeCircle,
      keywords: ["limit", "quota"],
    },
    {
      id: "feature-flags",
      labelKey: "featureFlags.title",
      descriptionKey: "featureFlags.pageDescription",
      to: "/admin/feature-flags",
      icon: Flag,
      keywords: ["feature", "flag"],
    },
    {
      id: "deprecated-features",
      labelKey: "deprecatedFeatures.title",
      descriptionKey: "deprecatedFeatures.description",
      to: "/admin/deprecated-features",
      icon: ShieldAlert,
      keywords: ["deprecated", "compatibility"],
    },
    {
      id: "cluster",
      labelKey: "cluster.title",
      descriptionKey: "cluster.description",
      to: "/admin/cluster",
      icon: Boxes,
      keywords: ["cluster", "name", "statistics", "definition", "import", "export"],
    },
  ],
};

export type BuildNavigationInput = {
  userTags: readonly string[];
  extensions: Array<{ javascript?: string; javascript_src?: string }>;
};

function toNavigationItem(
  extension: ExtensionDescriptor,
  userTags: readonly string[],
): NavigationItem {
  const user = { name: "navigation", tags: [...userTags] };
  return {
    id: extension.id,
    labelKey: extension.translationKey,
    descriptionKey: extension.descriptionKey,
    to: extension.routePrefix,
    icon: extension.icon,
    keywords: extension.keywords,
    children: extension.children
      .filter((child) => evaluatePermission(child.accessPolicy, user, null).kind !== "deny")
      .map((child) => ({
        id: child.id,
        labelKey: child.translationKey,
        descriptionKey: child.descriptionKey,
        to: child.route,
        keywords: child.keywords,
      })),
  };
}

export function buildNavigation({ userTags, extensions }: BuildNavigationInput): NavigationGroup[] {
  const groups = [monitorGroup, topologyGroup];
  const user = { name: "navigation", tags: [...userTags] };

  if (evaluatePermission(ADMIN_ACCESS_POLICY, user, null).kind !== "deny") {
    groups.push(administrationGroup);
  }

  const extensionItems = getAvailableExtensionNavigation(extensions, userTags).map((extension) =>
    toNavigationItem(extension, userTags),
  );

  if (extensionItems.length > 0) {
    groups.push({
      id: "extensions",
      labelKey: "nav.groups.extensions",
      items: extensionItems,
    });
  }

  return groups;
}
