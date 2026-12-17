import { CommunityNavigation } from "@/components/community-navigation";
import { PendingIconButton } from "@/components/pending-icon-button";
import { NotificationSoundSettings } from "@/components/notification-sound-settings";
import { PushNotificationSettings } from "@/components/push-notification-settings";
import { NotificationDestinationLink } from "@/components/notification-destination-link";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { markNotificationRead, markAllNotificationsRead } from "../notification-actions";
import styles from "./notifications.module.css";

type SpotlightDigestItem = { title?: string; category?: string; source?: string; summary?: string; article_url?: string };
type Notification = {
  id: string; recipient_id: string; actor_id: string | null; kind: string; subject_id: string | null;
  created_at: string; read_at: string | null;
  metadata?: { title?: string; body?: string; url?: string; topic?: string; source?: string; article_url?: string; item_count?: number; digest_items?: SpotlightDigestItem[] } | null;
};
type Profile = { id: string; display_name: string; handle: string | null; initials: string; avatar_color: string; avatar_path: string | null };
type Category = "all" | "social" | "spotlight" | "account";

const SPOTLIGHT_KINDS = new Set(["spotlight_new", "spotlight_updated", "spotlight_digest"]);
const ACCOUNT_KINDS = new Set(["platform_update", "spotlight_submission_approved", "spotlight_submission_changes_requested", "spotlight_submission_rejected"]);

function categoryOf(n: Notification): Exclude<Category, "all"> {
  if (SPOTLIGHT_KINDS.has(n.kind)) return "spotlight";
  if (ACCOUNT_KINDS.has(n.kind) || n.kind.startsWith("spotlight_submission_")) return "account";
  return "social";
}
function label(kind: string, actor: string, metadata?: Notification["metadata"]) {
  if (kind === "platform_update") return (metadata?.title || "TIZIBANE has a new update") + (metadata?.body ? " — " + metadata.body : "");
  const spotlightTitle = typeof metadata?.title === "string" && metadata.title.trim() ? metadata.title : typeof metadata?.topic === "string" ? metadata.topic : "fresh content";
  switch (kind) {
    case "friend_request": return actor + " sent you a friend request.";
    case "friend_accepted": return actor + " accepted your friend request.";
    case "friend_declined": return actor + " declined your friend request.";
    case "message": return actor + " sent you a private message.";
    case "comment": return actor + " commented on your post.";
    case "reaction": return actor + " reacted to your post.";
    case "follow": return actor + " started following you.";
    case "event_attendance": return actor + " responded to your event.";
    case "spotlight_new": return "New in Spotlight: " + spotlightTitle + ".";
    case "spotlight_updated": return "Spotlight has been updated: " + spotlightTitle + ".";
    case "spotlight_digest": return "Your Spotlight catch-up is ready.";
    case "spotlight_submission_approved": return metadata?.body || "Your Spotlight submission has been approved and published.";
    case "spotlight_submission_changes_requested": return metadata?.body || "The Spotlight review team has requested a few changes to your submission.";
    case "spotlight_submission_rejected": return metadata?.body || "Thank you for submitting your work. We are unable to approve it at this time.";
    case "group_join_request": return actor + " requested to join your group.";
    case "group_join_approved": return "Your request to join a group was approved.";
    case "group_join_declined": return "Your request to join a group was declined.";
    default: return actor + " has an update for you.";
  }
}
function spotlightTopicId(value?: string) {
  const normalized = (value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (normalized.includes("music")) return "music-reviews";
  if (normalized.includes("sport")) return "sports-feed";
  if (normalized.includes("chipata") || normalized.includes("eastern province")) return "chipata-activities";
  if (normalized.includes("politic") || normalized.includes("government")) return "zambian-politics";
  if (normalized.includes("trad") || normalized.includes("forex") || normalized.includes("market")) return "learn-trading";
  if (normalized.includes("business") || normalized.includes("entrepreneur")) return "business-hub";
  return "";
}
function spotlightHref(articleUrl?: string, title?: string, topic?: string) {
  const params = new URLSearchParams();
  if (articleUrl) params.set("story", articleUrl);
  if (title) params.set("title", title);
  const topicId = spotlightTopicId(topic || title);
  if (topicId) params.set("topic", topicId);
  return "/home/connect" + (params.size ? "?" + params.toString() : "");
}
function notificationActionLabel(kind: string) {
  if (kind.startsWith("spotlight_submission_")) return "View my submission";
  if (kind === "spotlight_new" || kind === "spotlight_updated" || kind === "spotlight_digest") return "Explore Spotlight";
  if (kind === "platform_update") return "Read update";
  return "Open";
}
function destination(n: Notification) {
  if (n.kind.startsWith("spotlight_submission_")) return "/home/connect#submit-review";
  if (n.kind === "platform_update" && n.metadata?.url?.startsWith("/") && !n.metadata.url.startsWith("//")) return n.metadata.url;
  if (n.kind === "spotlight_digest") return "/home/connect";
  if (n.kind === "spotlight_new" || n.kind === "spotlight_updated") return spotlightHref(n.metadata?.article_url, n.metadata?.title, n.metadata?.topic);
  if (n.kind === "message" && n.subject_id) return "/home/messages?conversation=" + encodeURIComponent(n.subject_id);
  if (["friend_request", "friend_accepted", "friend_declined", "follow"].includes(n.kind)) return "/home/people";
  if (n.kind === "event_attendance") return "/home/events";
  if (n.kind.startsWith("group_join_")) return "/home/groups";
  return "/home";
}
function topicName(id: string) {
  return ({ "music-reviews": "Music Reviews", "sports-feed": "Sports Feed", "chipata-activities": "Chipata Activities", "zambian-politics": "Zambian Politics", "learn-trading": "Online Trading", "business-hub": "Business" } as Record<string, string>)[id] || "Spotlight";
}
function digestPreview(items: SpotlightDigestItem[]) {
  const seen = new Set<string>();
  return items.filter(item => typeof item.title === "string" && typeof item.article_url === "string" && item.article_url.startsWith("https://"))
    .filter(item => { const key = item.title!.trim().toLowerCase(); if (!key || seen.has(key)) return false; seen.add(key); return true; });
}

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ error?: string; topic?: string; category?: string }> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const topicFilter = params.topic || "";
  const categoryFilter: Category = ["all", "social", "spotlight", "account"].includes(params.category || "") ? params.category as Category : "all";
  const { data: mutedRows } = await supabase.from("member_preferences").select("member_id").eq("owner_id", user.id).eq("muted", true);
  const mutedActorIds = new Set((mutedRows ?? []).map(row => row.member_id as string));
  const { data: rows, error } = await supabase.from("notifications").select("id,recipient_id,actor_id,kind,subject_id,created_at,read_at,metadata").order("created_at", { ascending: false }).limit(100);
  const allNotifications = ((rows ?? []) as Notification[]).filter(n => !n.actor_id || !mutedActorIds.has(n.actor_id)).slice(0, 60);
  const topicNotifications = topicFilter ? allNotifications.filter(n => {
    if (n.kind === "spotlight_new" || n.kind === "spotlight_updated") return spotlightTopicId(n.metadata?.topic || n.metadata?.title) === topicFilter;
    if (n.kind === "spotlight_digest") return (n.metadata?.digest_items ?? []).some(item => spotlightTopicId(item.category || item.title) === topicFilter);
    return false;
  }) : allNotifications;
  const counts = {
    all: topicNotifications.length,
    social: topicNotifications.filter(n => categoryOf(n) === "social").length,
    spotlight: topicNotifications.filter(n => categoryOf(n) === "spotlight").length,
    account: topicNotifications.filter(n => categoryOf(n) === "account").length,
  };
  const notifications = categoryFilter === "all" ? topicNotifications : topicNotifications.filter(n => categoryOf(n) === categoryFilter);
  const unread = notifications.filter(n => !n.read_at).length;
  const actorIds = [...new Set(notifications.map(n => n.actor_id).filter((id): id is string => Boolean(id)))];
  let profiles: Profile[] = [];
  if (actorIds.length) {
    const { data } = await supabase.from("profiles").select("id,display_name,handle,initials,avatar_color,avatar_path").in("id", actorIds);
    profiles = (data ?? []) as Profile[];
  }
  const profileById = new Map(profiles.map(p => [p.id, p]));
  const avatarPaths = [...new Set(profiles.map(p => p.avatar_path).filter((path): path is string => Boolean(path)))];
  const { data: signedAvatars } = avatarPaths.length ? await supabase.storage.from("community-photos").createSignedUrls(avatarPaths, 3600) : { data: [] };
  const avatarUrlByPath = new Map((signedAvatars ?? []).map(item => [item.path, item.signedUrl]));
  const avatarUrls: Record<string, string> = {};
  for (const profile of profiles) { const url = profile.avatar_path ? avatarUrlByPath.get(profile.avatar_path) : null; if (url) avatarUrls[profile.id] = url; }

  const categoryLinks: { id: Category; label: string }[] = [
    { id: "all", label: "All activity" }, { id: "social", label: "Social" }, { id: "spotlight", label: "Spotlight" }, { id: "account", label: "Account" },
  ];
  const filterHref = (category: Category) => "/home/notifications" + (topicFilter ? "?topic=" + encodeURIComponent(topicFilter) + (category !== "all" ? "&category=" + category : "") : category !== "all" ? "?category=" + category : "");
  return <main className={`app-layout notifications-page ${styles.page}`}>
    <CommunityNavigation active="notifications" />
    <section className="app-main"><header className="topbar"><Link href="/home" className="back-link">← Community home</Link></header>
      <div className={`app-content ${styles.content}`}>
        {params.error && <div className="notice" role="alert">{params.error}</div>}
        <div className={styles.header}>
          <div><span className="eyebrow">Your community, at a glance</span><h1>Notifications</h1><p>Important moments first. The rest, neatly organised.</p></div>
          {unread > 0 && <form action={markAllNotificationsRead}><PendingIconButton className={`text-action ${styles.markAll}`} label="Mark all notifications as read" pendingLabel="Updating…">Mark all as read</PendingIconButton></form>}
        </div>
        <nav className={styles.filters} aria-label="Filter notifications">
          {categoryLinks.map(item => <Link key={item.id} href={filterHref(item.id)} aria-current={categoryFilter === item.id ? "page" : undefined} className={categoryFilter === item.id ? styles.filterActive : styles.filter}>
            {item.label}<span>{counts[item.id]}</span>
          </Link>)}
        </nav>
        <div className={styles.feedMeta}><strong>{unread} unread</strong><span>{notifications.length} {notifications.length === 1 ? "notification" : "notifications"}</span></div>
        {error ? <div className="module"><h3>Notifications unavailable</h3><p>Please refresh.</p></div> : notifications.length === 0 ? <div className={`empty-state ${styles.empty}`}><div className="empty-symbol">♢</div><h3>All caught up.</h3><p>When something important happens, you’ll find it here.</p></div> :
          <div className={styles.list}>{notifications.map(n => {
            const actor = n.actor_id ? profileById.get(n.actor_id) : undefined;
            const name = actor?.display_name || "A TIZIBANE member";
            const category = categoryOf(n);
            const digestItems = n.kind === "spotlight_digest" ? digestPreview(n.metadata?.digest_items ?? []) : [];
            const categoryCounts = new Map<string, number>();
            for (const item of digestItems) { const topic = topicName(spotlightTopicId(item.category || item.title)); categoryCounts.set(topic, (categoryCounts.get(topic) || 0) + 1); }
            return <article key={n.id} className={`${styles.card} ${!n.read_at ? styles.unread : ""} ${category === "social" ? styles.socialCard : ""}`}>
              <div className={styles.cardMain}>
                {n.actor_id && avatarUrls[n.actor_id] ? <img src={avatarUrls[n.actor_id]} alt="" className={`person-avatar ${styles.avatar}`} loading="lazy" decoding="async" /> :
                  <div className={`person-avatar person-avatar-fallback ${styles.avatar}`}>{actor?.initials || (category === "spotlight" ? "S" : category === "account" ? "TZ" : "TZ")}</div>}
                <div className={styles.copy}>
                  <div className={styles.cardTop}><span className={styles.kind}>{category === "social" ? "COMMUNITY" : category === "spotlight" ? "SPOTLIGHT" : "ACCOUNT"}</span>{!n.read_at && <span className={styles.unreadDot} aria-label="Unread" />}</div>
                  <p className={styles.message}>{label(n.kind, name, n.metadata)}</p>
                  {n.kind === "spotlight_digest" && <div className={styles.digest}>
                    <div className={styles.digestSummary}><strong>{n.metadata?.item_count ?? digestItems.length} stories</strong><span>in your latest catch-up</span></div>
                    {categoryCounts.size > 0 && <div className={styles.topicChips}>{[...categoryCounts].map(([topic, count]) => <span key={topic}>{topic}<b>{count}</b></span>)}</div>}
                    {digestItems.length > 0 && <details className={styles.storyDetails} data-contrast="dark-ink">
                      <summary>Browse the stories <span>{digestItems.length}</span></summary>
                      <ul>{digestItems.map((item, index) => <li key={item.article_url}><NotificationDestinationLink notificationId={n.id} href={spotlightHref(item.article_url, item.title, item.category)}>{item.title}</NotificationDestinationLink>{item.category && <small>{item.category}</small>}</li>)}</ul>
                    </details>}
                  </div>}
                  {n.kind !== "spotlight_digest" && n.metadata?.body && n.kind !== "platform_update" && <p className={styles.detail}>{n.metadata.body}</p>}
                  <div className={styles.cardFooter}><time dateTime={n.created_at}>{new Date(n.created_at).toLocaleString("en-ZM", { dateStyle: "medium", timeStyle: "short" })}</time>
                    <NotificationDestinationLink notificationId={n.id} href={destination(n)} className={styles.openLink}>{notificationActionLabel(n.kind)}</NotificationDestinationLink>
                  </div>
                </div>
              </div>
              {!n.read_at && <form action={markNotificationRead} className={styles.readForm}><input type="hidden" name="notification_id" value={n.id} /><PendingIconButton className={`text-action muted-action ${styles.readButton}`} label="Mark notification as read" pendingLabel="Updating…">Mark read</PendingIconButton></form>}
            </article>;
          })}</div>}
        <div className={styles.preferences}><NotificationSoundSettings /><PushNotificationSettings userId={user.id} vapidPublicKey={process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY ?? ""} /></div>
      </div>
    </section>
  </main>;
}
