import { describe, expect, it } from "vitest";
import { Cable } from "lucide-react";
import type { NavigationGroup } from "./navigation-types";
import { findActiveNavigationMatch } from "./navigation-matching";

const groups: NavigationGroup[] = [
  {
    id: "topology",
    labelKey: "nav.groups.topology",
    items: [
      {
        id: "connections",
        labelKey: "nav.connections",
        to: "/connections",
        icon: Cable,
        keywords: [],
        children: [
          {
            id: "sessions",
            labelKey: "connections.sessions",
            to: "/connections/sessions",
            keywords: [],
          },
        ],
      },
    ],
  },
];

describe("findActiveNavigationMatch", () => {
  it("matches the deepest navigation item for a nested resource route", () => {
    expect(findActiveNavigationMatch(groups, "/connections/sessions/7")).toMatchObject({
      to: "/connections/sessions",
      child: { id: "sessions" },
    });
  });

  it("does not match routes that only share a prefix", () => {
    expect(findActiveNavigationMatch(groups, "/connections-archive")).toBeUndefined();
  });
});
