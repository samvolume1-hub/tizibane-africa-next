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
  { href: "/home/connect", label: "Spotlight", key: "connect" },
  { href: "/home/announcements", label: "Announcements", key: "announcements" },
  { href: "/home/activity", label: "Community activity", key: "activity" },
  { href: "/home/events", label: "Events", key: "events" },
  { href: "/home/premium", label: "Premium advertising", key: "premium" },
  { href: "/home/blocked", label: "Blocked", key: "blocked" },
  { href: "/home/settings", label: "Settings", key: "settings" },
] as const;

export type NavigationItem = { href: string; label: string; key: string; icon: string };
export type NavigationGroup = { label: string; items: NavigationItem[] };

export const navigationGroups: NavigationGroup[] = [
  { label: "COMMUNITY", items: [
    { href: "/home", label: "Activity", key: "home", icon: "activity" },
    { href: "/home/announcements", label: "Announcements", key: "announcements", icon: "announcements" },
    { href: "/home/blocked", label: "Blocked Members", key: "blocked", icon: "blocked" },
  ]},
  { label: "DISCOVERY", items: [
    { href: "/home/connect", label: "Connections", key: "connect", icon: "link" },
    { href: "/home/people", label: "Find People", key: "people", icon: "people" },
  ]},
  { label: "SOCIAL", items: [
    { href: "/home/groups", label: "Groups", key: "groups", icon: "groups" },
    { href: "/home/groups", label: "Group Details", key: "groups", icon: "shield" },
    { href: "/home/people", label: "Member Profiles", key: "people", icon: "profile" },
    { href: "/home/stories", label: "Stories", key: "stories", icon: "stories" },
  ]},
  { label: "COMMUNICATION", items: [
    { href: "/home/messages", label: "Messages", key: "messages", icon: "mail" },
    { href: "/home/messages", label: "Conversations", key: "messages", icon: "messages" },
    { href: "/home/notifications", label: "Notifications", key: "notifications", icon: "notifications" },
  ]},
  { label: "EVENTS", items: [
    { href: "/home/events", label: "Events", key: "events", icon: "events" },
    { href: "/home/events#event-create", label: "Create Event", key: "events", icon: "plus" },
  ]},
  { label: "ACCOUNT", items: [
    { href: "/home/profile", label: "My Profile", key: "profile", icon: "profile" },
    { href: "/home/settings", label: "Settings", key: "settings", icon: "settings" },
  ]},
  { label: "BUSINESS", items: [
    { href: "/home/premium", label: "Advertising", key: "premium", icon: "premium" },
    { href: "/home/premium", label: "Premium Advertising", key: "premium", icon: "premium" },
  ]},
  { label: "ADMINISTRATION", items: [
    { href: "/home/announcements", label: "Announcement Management", key: "announcements", icon: "announcements" },
    { href: "/home/premium", label: "Premium Admin", key: "premium", icon: "premium" },
    { href: "/home/settings", label: "Account Management", key: "settings", icon: "settings" },
  ]},
];

export const mobileNavigationItems: NavigationItem[] = [
  { href: "/home", label: "Activity", key: "home", icon: "activity" },
  { href: "/home/people", label: "People", key: "people", icon: "people" },
  { href: "/home/groups", label: "Groups", key: "groups", icon: "groups" },
  { href: "/home/messages", label: "Messages", key: "messages", icon: "mail" },
  { href: "/home/profile", label: "Profile", key: "profile", icon: "profile" },
];
