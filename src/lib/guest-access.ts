export const GUEST_DESTINATIONS = {
  spotlight: {
    title: "SPOTLIGHT",
    route: "/home/connect",
    description: "Stories, ideas and community highlights.",
    subtitle: "Public stories, community highlights and ideas worth discovering.",
    rpc: "guest_read_spotlight",
    empty: "There are no approved Spotlight stories to show right now.",
  },
  explore: {
    title: "EXPLORE",
    route: "/home/people",
    description: "Meet members who have chosen to make their profiles public.",
    subtitle: "Meet members who have chosen to make their profiles public.",
    rpc: "guest_read_explore",
    empty: "There are no public member profiles to show right now.",
  },
  business: {
    title: "BUSINESS",
    route: "/home/premium",
    description: "Discover published public business listings.",
    subtitle: "Discover published and approved local products and business listings.",
    rpc: "guest_read_business",
    empty: "There are no published business listings to show right now.",
  },
  groups: {
    title: "GROUPS",
    route: "/home/groups",
    description: "Discover public groups and shared interests.",
    subtitle: "Discover public groups and the communities bringing people together.",
    rpc: "guest_read_groups",
    empty: "There are no public groups to show right now.",
  },
  funzone: {
    title: "FUNZONE",
    route: "/home/events",
    description: "Find upcoming public events and activities.",
    subtitle: "Find upcoming public events and activities around the community.",
    rpc: "guest_read_funzone",
    empty: "There are no upcoming public activities to show right now.",
  },
} as const;

export type GuestDestination = keyof typeof GUEST_DESTINATIONS;

export const GUEST_ROUTE_DESTINATIONS: Record<string, GuestDestination> = Object.fromEntries(
  Object.entries(GUEST_DESTINATIONS).map(([destination, config]) => [config.route, destination]),
 ) as unknown as Record<string, GuestDestination>;

export function isGuestDestination(value: string): value is GuestDestination {
  return Object.prototype.hasOwnProperty.call(GUEST_DESTINATIONS, value);
}
