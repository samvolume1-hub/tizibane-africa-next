export const primaryNavigationItems = [
  { href: "/home", label: "Home", key: "home" },
  { href: "/home/profile", label: "My profile", key: "profile" },
  { href: "/home/people", label: "People", key: "people" },
  { href: "/home/messages", label: "Messages", key: "messages" },
  { href: "/home/groups", label: "Groups", key: "groups" },
  { href: "/home/stories", label: "Stories", key: "stories" },
  { href: "/home/notifications", label: "Notifications", key: "notifications" },
] as const;

export const secondaryNavigationItems = [
  { href: "/home/connect", label: "SPOTLIGHT", key: "connect" },
  { href: "/home/announcements", label: "Announcements", key: "announcements" },
  { href: "/home/activity", label: "Community activity", key: "activity" },
  { href: "/home/events", label: "FUNZONE", key: "events" },
  { href: "/home/premium", label: "Premium advertising", key: "premium" },
  { href: "/home/blocked", label: "Blocked", key: "blocked" },
  { href: "/home/settings", label: "Settings", key: "settings" },
] as const;

export type NavigationItem = { href: string; label: string; key: string; icon: string; children?: NavigationItem[] };
export type NavigationGroup = { label: string; items: NavigationItem[] };

export const navigationGroups: NavigationGroup[] = [
  {
    label: "MAIN DESTINATIONS",
    items: [
      {
        href: "/home",
        label: "Activity",
        key: "home",
        icon: "activity",
        children: [
          { href: "/home", label: "Activity Feed", key: "home", icon: "activity" },
          { href: "/home/stories", label: "Stories", key: "stories", icon: "stories" },
          { href: "/home/events", label: "FUNZONE", key: "events", icon: "events" },
        ],
      },
      { href: "/home/people", label: "Find People", key: "people", icon: "people" },
      { href: "/home/groups", label: "Groups", key: "groups", icon: "groups" },
      {
        href: "/home/connect",
        label: "SPOTLIGHT",
        key: "connect",
        icon: "link",
        children: [
          { href: "/home/connect", label: "Spotlight Home", key: "connect", icon: "link" },
          { href: "/home/premium", label: "Business & Advertising", key: "premium", icon: "premium" },
          { href: "/home/announcements", label: "Announcements", key: "announcements", icon: "announcements" },
          { href: "/home/people", label: "Member Profiles", key: "people", icon: "profile" },
        ],
      },
    ],
  },
  {
    label: "ADMINISTRATION",
    items: [
      { href: "/home/announcements/manage", label: "Announcement Management", key: "announcements", icon: "announcements" },
      { href: "/home/premium/admin", label: "Premium Admin", key: "premium", icon: "premium" },
      { href: "/home/premium/admin/accounts", label: "Account Management", key: "settings", icon: "settings" },
    ],
  },
];

export const mobileNavigationItems: NavigationItem[] = [
  { href: "/home", label: "Activity", key: "home", icon: "activity" },
  { href: "/home/people", label: "Discover", key: "people", icon: "compass" },
  { href: "/home#post-body", label: "Create", key: "create", icon: "plus" },
  { href: "/home/connect", label: "Spotlight", key: "connect", icon: "link" },
  { href: "/home/profile", label: "Profile", key: "profile", icon: "profile" },
];
