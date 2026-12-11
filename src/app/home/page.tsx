import { CommunityNavigation } from "@/components/community-navigation";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createPost } from "../auth-actions";
import { createComment, toggleReaction, updatePost, deletePost, replacePostPhoto, removePostPhoto, updateComment, deleteComment } from "./post-actions";
import { ContentMoreMenu } from "@/components/content-more-menu";
import { ReportControl } from "./report-control";
import { PendingIconButton } from "@/components/pending-icon-button";
import { PostReactionPicker } from "@/components/post-reaction-picker";
import { CompressedImageForm } from "@/components/compressed-image-form";
import styles from "./post-more-menu.module.css";
import dashboardStyles from "./bolt-dashboard.module.css";
import { filterDiscoveryPeople, rankDiscoveryPeople, rankDiscoveryPosts } from "@/lib/member-discovery";

type Post = {
  id: string;
  author_id: string;
  body: string;
  photo_path: string | null;
  visibility: string;
  created_at: string;
};
type Profile = {
  id: string;
  display_name: string;
  handle: string | null;
  initials: string;
  avatar_color: string;
  avatar_path: string | null;
};
function initialsFromName(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "M";
}

type Reaction = { post_id: string; user_id: string; reaction: string };
type Comment = { id: string; post_id: string; author_id: string; body: string; created_at: string };
type HomeGroup = { id: string; name: string; category: string; description: string; visibility: string };
type HomeEvent = { id: string; name: string; category: string; location: string; starts_at: string; is_public: boolean };
type HomeActivity = { id: number; actor_id: string | null; event_type: string; target_type: string; target_id: string; created_at: string };
type HomeStory = { id: string; author_id: string; caption: string; photo_path: string | null; created_at: string; expires_at: string };
type SuggestedPerson = { id: string; display_name: string; handle: string | null; bio: string | null; location: string | null; avatar_path: string | null; initials: string | null; avatar_color: string | null };
type NewMember = { id: string; display_name: string | null; avatar_path: string | null; initials: string | null; avatar_color: string | null; created_at: string };

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ posted?: string; commented?: string; error?: string; welcome?: string; updated?: string; deleted?: string; cleanup?: string; q?: string }>;
}) {
  const params = await searchParams;
  let supabase;
  try {
    supabase = await createClient();
  } catch {
    redirect("/login?error=Connect%20the%20Supabase%20project%20to%20continue");
  }

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) {
    throw new Error("TIZIBANE could not verify your session. Please retry when your connection is stable.");
  }
  if (!user) redirect("/login");

  const [
    { data: ownProfile },
    { data: newMembersResult },
    preferenceResult,
    discoveryPreferencesResult,
    groupPreviewResult,
    eventPreviewResult,
    activityPreviewResult,
    storyPreviewResult,
    discoverySignalsResult,
    friendshipResult,
    followResult,
    blockedPeopleResult,
    groupMembershipResult,
    conversationMembershipResult,
  ] = await Promise.all([
    supabase.from("profiles").select("id,display_name,handle,avatar_path,avatar_color,initials,location,bio").eq("id", user.id).maybeSingle(),
    supabase.from("profiles").select("id,display_name,avatar_path,initials,avatar_color,created_at").neq("id", user.id).gte("created_at", new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString()).order("created_at", { ascending: false }).limit(12),
    supabase.from("member_preferences").select("member_id").eq("owner_id", user.id).eq("muted", true),
    supabase.from("member_discovery_preferences").select("interests,country").eq("user_id", user.id).maybeSingle(),
    supabase.from("groups").select("id,name,category,description,visibility").eq("visibility", "public").order("created_at", { ascending: false }).limit(3),
    supabase.from("events").select("id,name,category,location,starts_at,is_public").eq("is_public", true).gte("ends_at", new Date().toISOString()).order("starts_at", { ascending: true }).limit(2),
    supabase.from("community_activity").select("id,actor_id,event_type,target_type,target_id,created_at").order("created_at", { ascending: false }).limit(12),
    supabase.from("stories").select("id,author_id,caption,photo_path,created_at,expires_at").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(120),
    supabase.rpc("get_member_discovery_candidates"),
    supabase.from("friendships").select("requester_id,recipient_id,status").or("requester_id.eq." + user.id + ",recipient_id.eq." + user.id),
    supabase.from("follows").select("followed_id").eq("follower_id", user.id),
    supabase.from("blocked_users").select("blocked_id").eq("blocker_id", user.id),
    supabase.from("group_members").select("group_id").eq("user_id", user.id).eq("status", "active"),
    supabase.from("conversation_members").select("conversation_id").eq("user_id", user.id),
  ]);
  const discoveryPreferences = discoveryPreferencesResult.data as { interests?: string[]; country?: string } | null;
  const displayName = String(
    ownProfile?.display_name || user.user_metadata?.display_name || user.email?.split("@")[0] || "Member",
  );
  const mutedMemberIds = new Set((preferenceResult.data ?? []).map((row) => row.member_id as string));
  const featuredGroups = (groupPreviewResult.data ?? []) as HomeGroup[];
  const blockedIds = new Set((blockedPeopleResult.data ?? []).map((row) => row.blocked_id as string));
  // The existing profile RLS enforces visibility and mutual block rules; honour mute and block lists too.
  const newMembers = ((newMembersResult.data ?? []) as NewMember[]).filter((member) => !mutedMemberIds.has(member.id) && !blockedIds.has(member.id)).slice(0, 12);
  const discoverySignals = (discoverySignalsResult.data ?? []) as { member_id: string; mutual_connections: number; discoverable_interests: string[] }[];
  const mutualConnectionCounts = new Map(discoverySignals.map((row) => [row.member_id, row.mutual_connections]));
  const discoverableInterestByMember = new Map(discoverySignals.map((row) => [row.member_id, row.discoverable_interests ?? []]));
  const discoveryCandidateIds = discoverySignals.map((row) => row.member_id);
  const candidateProfileBatches = [];
  if (!discoverySignalsResult.error && discoveryCandidateIds.length) {
    // Keep profile hydration bounded: four 200-member requests at a time.
    for (let batchStart = 0; batchStart < discoveryCandidateIds.length; batchStart += 800) {
      const batchCount = Math.min(4, Math.ceil((discoveryCandidateIds.length - batchStart) / 200));
      const batchResults = await Promise.all(Array.from({ length: batchCount }, (_, batch) => {
        const start = batchStart + batch * 200;
        return supabase.from("profiles").select("id,display_name,handle,bio,location,avatar_path,initials,avatar_color")
          .in("id", discoveryCandidateIds.slice(start, start + 200));
      }));
      candidateProfileBatches.push(...batchResults);
    }
  }
  const candidateProfilesResult = {
    data: candidateProfileBatches.flatMap((batch) => batch.data ?? []),
    error: candidateProfileBatches.find((batch) => batch.error)?.error ?? null,
  };
  const friendshipRows = (friendshipResult.data ?? []) as { requester_id: string; recipient_id: string; status: string }[];
  const acceptedConnectionIds = friendshipRows.filter((row) => row.status === "accepted")
    .map((row) => row.requester_id === user.id ? row.recipient_id : row.requester_id);
  const groupJoinedCount = (groupMembershipResult.data ?? []).length;
  const conversationIds = [...new Set((conversationMembershipResult.data ?? []).map((row) => row.conversation_id as string))];
  let messageCount = 0;
  let unreadMessageCount = 0;
  if (conversationIds.length) {
    const [messageCountResult, unreadMessageResult] = await Promise.all([
      supabase.from("messages").select("id", { count: "exact", head: true }).in("conversation_id", conversationIds),
      supabase.from("conversation_unread_counts").select("unread_count").in("conversation_id", conversationIds),
    ]);
    messageCount = messageCountResult.count ?? 0;
    unreadMessageCount = (unreadMessageResult.data ?? []).reduce((total, row) => total + Number(row.unread_count ?? 0), 0);
  }
  const pendingConnectionIds = friendshipRows.filter((row) => row.status === "pending")
    .map((row) => row.requester_id === user.id ? row.recipient_id : row.requester_id);
  const followedIds = (followResult.data ?? []).map((row) => row.followed_id as string);
  const excludedSuggestionIds = new Set([
    ...acceptedConnectionIds, ...pendingConnectionIds, ...followedIds,
    ...mutedMemberIds, ...blockedIds,
  ]);
  const suggestionsAvailable = !discoverySignalsResult.error && !candidateProfilesResult.error
    && !friendshipResult.error && !followResult.error && !blockedPeopleResult.error && !preferenceResult.error;
  const suggestedPeople = suggestionsAvailable
    ? rankDiscoveryPeople(
        filterDiscoveryPeople(
          ((candidateProfilesResult.data ?? []) as SuggestedPerson[]).map((person) => ({
            ...person,
            discoverable_interests: discoverableInterestByMember.get(person.id) ?? [],
          })),
          excludedSuggestionIds,
        ),
        {
          interests: discoveryPreferences?.interests,
          location: ownProfile?.location,
          bio: ownProfile?.bio,
          mutualConnections: mutualConnectionCounts,
        },
      ).slice(0, 3)
    : [];
  const upcomingEvents = (eventPreviewResult.data ?? []) as HomeEvent[];
  const recentActivity = ((activityPreviewResult.data ?? []) as HomeActivity[]).filter((item) => !item.actor_id || !mutedMemberIds.has(item.actor_id));
  // RLS applies the story audience rules; mirror the feed's mute preference here as well.
  const activeStories = ((storyPreviewResult.data ?? []) as HomeStory[])
    .filter((story) => !mutedMemberIds.has(story.author_id))
    .slice(0, 12);
  // Discover the full 90-day eligible feed. A fixed upper timestamp keeps offset
  // pages stable while four bounded page requests can run concurrently.
  const postSnapshotAt = new Date().toISOString();
  const postFreshnessCutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  const postCandidates: Post[] = [];
  let postCandidateLoadError = false;
  const loadPostPage = async (offset: number) => supabase
    .from("posts")
    .select("id,author_id,body,photo_path,visibility,created_at")
    .gte("created_at", postFreshnessCutoff)
    .lte("created_at", postSnapshotAt)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .range(offset, offset + 99);
  const firstPostPage = await loadPostPage(0);
  if (firstPostPage.error) {
    postCandidateLoadError = true;
  } else {
    const firstBatch = (firstPostPage.data ?? []) as Post[];
    postCandidates.push(...firstBatch);
    let nextOffset = 100;
    let hasMorePosts = firstBatch.length === 100;
    while (hasMorePosts && !postCandidateLoadError) {
      const pageOffsets = [nextOffset, nextOffset + 100, nextOffset + 200, nextOffset + 300];
      const pageResults = await Promise.all(pageOffsets.map(loadPostPage));
      for (const result of pageResults) {
        if (result.error) {
          postCandidateLoadError = true;
          hasMorePosts = false;
          break;
        }
        const batch = (result.data ?? []) as Post[];
        postCandidates.push(...batch);
        if (batch.length < 100) {
          hasMorePosts = false;
          break;
        }
      }
      nextOffset += 400;
    }
  }
  let posts = postCandidates.filter((post) => !mutedMemberIds.has(post.author_id));
  const postIds = posts.map((post) => post.id);

  let reactions: Reaction[] = [];
  let comments: Comment[] = [];
  let interactionLoadError = postCandidateLoadError
    ? "Some feed recommendations could not be loaded. Please refresh and try again."
    : "";
  const postEngagement = new Map<string, {
    reactionCount: number;
    commentCount: number;
    memberReacted: boolean;
    memberCommented: boolean;
  }>();
  let interactionHistoryPosts: { id: string; body: string; created_at: string }[] = [];
  if (postIds.length) {
    const interactionHistoryCutoff = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
    const signalBatches = await Promise.all(
      Array.from({ length: Math.ceil(postIds.length / 500) }, (_, batch) =>
        supabase.rpc("get_post_discovery_signals", { p_post_ids: postIds.slice(batch * 500, (batch + 1) * 500) }),
      ),
    );
    const signalRows = signalBatches.flatMap((batch) => batch.data ?? []);
    const loadOwnHistory = async (source: "reactions" | "comments") => {
      const rows: { post_id: string; created_at: string }[] = [];
      for (let offset = 0; ; offset += 500) {
        const query = source === "reactions"
          ? supabase.from("post_reactions").select("post_id,created_at").eq("user_id", user.id)
          : supabase.from("comments").select("post_id,created_at").eq("author_id", user.id);
        const { data, error } = await query.gte("created_at", interactionHistoryCutoff)
          .order("created_at", { ascending: false }).order("post_id", { ascending: true }).range(offset, offset + 499);
        if (error) return { rows, error: true };
        const batch = (data ?? []) as { post_id: string; created_at: string }[];
        rows.push(...batch);
        if (batch.length < 500) return { rows, error: false };
      }
    };
    const [ownReactionHistory, ownCommentHistory] = await Promise.all([
      loadOwnHistory("reactions"),
      loadOwnHistory("comments"),
    ]);
    if (signalBatches.some((batch) => batch.error) || ownReactionHistory.error || ownCommentHistory.error) {
      interactionLoadError = "Some recommendation activity could not be loaded. Please refresh and try again.";
    }
    for (const signal of signalRows as {
      post_id: string; reaction_count: number; comment_count: number;
      member_reacted: boolean; member_commented: boolean;
    }[]) {
      postEngagement.set(signal.post_id, {
        reactionCount: Number(signal.reaction_count ?? 0),
        commentCount: Number(signal.comment_count ?? 0),
        memberReacted: Boolean(signal.member_reacted),
        memberCommented: Boolean(signal.member_commented),
      });
    }
    const historyPostIds = [...new Set([
      ...ownReactionHistory.rows.map((row) => row.post_id),
      ...ownCommentHistory.rows.map((row) => row.post_id),
    ])];
    const historyPostBatches = await Promise.all(
      Array.from({ length: Math.ceil(historyPostIds.length / 200) }, (_, batch) =>
        supabase.from("posts").select("id,body,created_at")
          .in("id", historyPostIds.slice(batch * 200, (batch + 1) * 200)),
      ),
    );
    if (historyPostBatches.some((batch) => batch.error)) {
      interactionLoadError = "Some recommendation history could not be loaded. Please refresh and try again.";
    }
    interactionHistoryPosts = historyPostBatches.flatMap((batch) => batch.data ?? []) as { id: string; body: string; created_at: string }[];
    // Only the signed-in member's own last-365-day interactions teach content preferences.
    reactions = ownReactionHistory.rows.map((row) => ({
      post_id: row.post_id, user_id: user.id, reaction: "",
    }));
    comments = ownCommentHistory.rows.map((row) => ({
      id: "", post_id: row.post_id, author_id: user.id, body: "", created_at: row.created_at,
    }));
  }

  // Rank the 90-day candidate pool using aggregate engagement plus the member's
  // own eligible interaction history, then preserve the existing 12-post Home viewport.
  posts = rankDiscoveryPosts(posts, {
    interests: discoveryPreferences?.interests,
    country: discoveryPreferences?.country,
    location: ownProfile?.location,
    reactions,
    comments,
    engagement: postEngagement,
    memberId: user.id,
    posts: interactionHistoryPosts,
  }).slice(0, 12);
  const visiblePostIds = new Set(posts.map((post) => post.id));
  if (visiblePostIds.size) {
    const [visibleReactionResult, visibleCommentResult] = await Promise.all([
      supabase.from("post_reactions").select("post_id,user_id,reaction")
        .in("post_id", [...visiblePostIds]).eq("user_id", user.id),
      supabase.from("comments").select("id,post_id,author_id,body,created_at")
        .in("post_id", [...visiblePostIds]).order("created_at", { ascending: false }).limit(60),
    ]);
    if (visibleReactionResult.error || visibleCommentResult.error) {
      interactionLoadError = "Some reactions or comments could not be loaded. Please refresh and try again.";
    }
    reactions = (visibleReactionResult.data ?? []) as Reaction[];
    comments = (visibleCommentResult.data ?? []) as Comment[];
  } else {
    reactions = [];
    comments = [];
  }

  const profileIds = [...new Set([
    user.id,
    ...posts.map((post) => post.author_id),
    ...comments.map((comment) => comment.author_id),
    ...activeStories.map((story) => story.author_id),
    ...suggestedPeople.map((person) => person.id),
    ...newMembers.map((person) => person.id),
  ])];
  let profiles: Profile[] = [];
  if (profileIds.length) {
    const profileResult = await supabase
      .from("profiles")
      .select("id,display_name,handle,initials,avatar_color,avatar_path")
      .in("id", profileIds);
    profiles = (profileResult.data ?? []) as Profile[];
  }
  if (ownProfile && !profiles.some((profile) => profile.id === user.id)) {
    profiles.push(ownProfile as Profile);
  }

  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  const reactionCounts: Record<string, number> = {};
  const commentCounts: Record<string, number> = {};
  const myReactions: Record<string, string> = {};
  for (const post of posts) {
    reactionCounts[post.id] = postEngagement.get(post.id)?.reactionCount ?? 0;
    commentCounts[post.id] = postEngagement.get(post.id)?.commentCount ?? 0;
  }
  for (const reaction of reactions) {
    if (reaction.user_id === user.id) myReactions[reaction.post_id] = reaction.reaction;
  }
  const commentsByPost: Record<string, Comment[]> = {};
  for (const comment of comments) {
    (commentsByPost[comment.post_id] ??= []).push(comment);
  }

  const photoUrls: Record<string, string> = {};
  const avatarUrls: Record<string, string> = {};
  // Sign every feed image in one Storage request instead of issuing a request
  // for each post photo and member avatar on slower mobile connections.
  const imagePaths = [...new Set([
    ...posts.map((post) => post.photo_path),
    ...activeStories.map((story) => story.photo_path),
    ...suggestedPeople.map((person) => person.avatar_path),
    ...newMembers.map((person) => person.avatar_path),
    ...profiles.map((profile) => profile.avatar_path),
  ].filter((path): path is string => Boolean(path)))];
  const { data: signedImages } = imagePaths.length
    ? await supabase.storage.from("community-photos").createSignedUrls(imagePaths, 60 * 60)
    : { data: [] };
  const signedUrlByPath = new Map((signedImages ?? []).map((item) => [item.path, item.signedUrl]));
  const storyPhotoUrls: Record<string, string> = {};
  for (const story of activeStories) {
    const url = story.photo_path ? signedUrlByPath.get(story.photo_path) : null;
    if (url) storyPhotoUrls[story.id] = url;
  }
  for (const post of posts) {
    const url = post.photo_path ? signedUrlByPath.get(post.photo_path) : null;
    if (url) photoUrls[post.id] = url;
  }
  for (const profile of profiles) {
    const url = profile.avatar_path ? signedUrlByPath.get(profile.avatar_path) : null;
    if (url) avatarUrls[profile.id] = url;
  }

  return (
    <main className="app-layout app-layout-home">
      <CommunityNavigation active="home" />

      <section className="app-main">
        <header className="topbar reference-topbar">
          <h1>Community</h1>
          <form action="/home/people" method="get" role="search" className="reference-search"><span aria-hidden="true">⌕</span><input name="q" type="search" placeholder="Search TIZIBANE" aria-label="Search members" defaultValue={params.q ?? ""} /></form>

        </header>
        <div className="app-content community-home-page">
          <section className="tizibane-page-intro">
            <Link href="/home#post-body" className="tizibane-page-create">＋ <span>Create Post</span></Link>
          </section>
          <section className={dashboardStyles.hero} aria-labelledby="community-hero-title">
            <div className={dashboardStyles.heroCopy}>
              <h2 className={dashboardStyles.heroTitle} id="community-hero-title">Connect and grow.</h2>
              <Link href="/home/people" className={dashboardStyles.heroAction}>Find people <span aria-hidden="true">↗</span></Link>
            </div>
            <div className={dashboardStyles.heroArt} aria-hidden="true">
              <span className={dashboardStyles.orbit} />
              <span className={`${dashboardStyles.orbit} ${dashboardStyles.orbitSecond}`} />
              <span className={dashboardStyles.brandMark}>T</span>
              <span className={`${dashboardStyles.sparkle} ${dashboardStyles.sparkleOne}`}>✦</span>
              <span className={`${dashboardStyles.sparkle} ${dashboardStyles.sparkleTwo}`}>✧</span>
              <span className={`${dashboardStyles.sparkle} ${dashboardStyles.sparkleThree}`}>✦</span>
            </div>
          </section>
          <div className="tizibane-section-heading">
            <div>
              <h2>Overview</h2>
            </div>
            <Link href="/home/people" className="tizibane-view-insights">View insights <span aria-hidden="true">→</span></Link>
          </div>
          <section className={dashboardStyles.metrics} aria-label="Your community overview">
            <Link href="/home/people" className={dashboardStyles.metric}>
              <span className={dashboardStyles.metricTop}>
                <span className={dashboardStyles.metricIcon} aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg></span>
                <span className={dashboardStyles.metricArrow} aria-hidden="true">↗</span>
              </span>
              <span className={dashboardStyles.metricValue}>{acceptedConnectionIds.length.toLocaleString("en-ZM")}</span>
              <strong>Connections</strong>
            </Link>
            <Link href="/home/groups" className={dashboardStyles.metric}>
              <span className={dashboardStyles.metricTop}>
                <span className={dashboardStyles.metricIcon} aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="6" cy="8.5" r="2" /><circle cx="12" cy="6.5" r="2.5" /><circle cx="18" cy="8.5" r="2" /><path d="M2 19a4.2 4.2 0 0 1 7.2-2.9M7.5 20a4.5 4.5 0 0 1 9 0M14.8 16.1A4.2 4.2 0 0 1 22 19" /></svg></span>
                <span className={dashboardStyles.metricArrow} aria-hidden="true">↗</span>
              </span>
              <span className={dashboardStyles.metricValue}>{groupJoinedCount.toLocaleString("en-ZM")}</span>
              <strong>Groups joined</strong>
            </Link>
            <Link href="/home/messages" className={dashboardStyles.metric}>
              <span className={dashboardStyles.metricTop}>
                <span className={dashboardStyles.metricIcon} aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="15" rx="3" /><path d="m7 9 5 4 5-4M8 21h8" /></svg></span>
                <span className={dashboardStyles.metricArrow} aria-hidden="true">↗</span>
              </span>
              <span className={dashboardStyles.metricValue}>{messageCount.toLocaleString("en-ZM")}</span>
              <strong>Messages</strong>
              <small>{unreadMessageCount.toLocaleString("en-ZM")} unread messages</small>
            </Link>
            <Link href="/home/events" className={dashboardStyles.metric}>
              <span className={dashboardStyles.metricTop}>
                <span className={dashboardStyles.metricIcon} aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18M8 14h3" /></svg></span>
                <span className={dashboardStyles.metricArrow} aria-hidden="true">↗</span>
              </span>
              <span className={dashboardStyles.metricValue}>{upcomingEvents.length.toLocaleString("en-ZM")}</span>
              <strong>Activities</strong>
            </Link>
          </section>
          <section className={dashboardStyles.newFaces} aria-labelledby="new-faces-title">
            <div className={dashboardStyles.discoveryHeading}>
              <div><span className={dashboardStyles.discoveryKicker}>WELCOME TO OUR COMMUNITY</span><h2 id="new-faces-title">NEW TO TIZIBANE</h2><p>Meet the newest members of our community.</p></div>
              <Link href="/home/people" className={dashboardStyles.discoveryViewAll}>See all <span aria-hidden="true">→</span></Link>
            </div>
            {newMembers.length ? <div className={dashboardStyles.newFacesRail} aria-label="Newest TIZIBANE members">
              {newMembers.map((member) => {
                const avatarUrl = member.avatar_path ? signedUrlByPath.get(member.avatar_path) : undefined;
                const memberName = member.display_name?.trim() || "TIZIBANE member";
                const memberInitials = member.initials || initialsFromName(memberName);
                return <Link className={dashboardStyles.newFace} href={"/home/member/" + member.id} key={member.id} aria-label={"View " + memberName + " profile"}>
                  <span className={dashboardStyles.newFaceAvatar}>{avatarUrl ? <img src={avatarUrl} alt="" loading="lazy" decoding="async" /> : <span style={{ background: member.avatar_color || "#8064a2" }}>{memberInitials}</span>}</span>
                  <span className={dashboardStyles.newFaceName}>{memberName}</span><span className={dashboardStyles.newFaceJoined}>NEW MEMBER</span>
                </Link>;
              })}
            </div> : <p className={dashboardStyles.newFacesEmpty}>New community members will appear here as they join.</p>}
          </section>
          <div className="reference-home-columns">
            <div className="reference-feed-column">
          {params.welcome && <div className="notice" role="status">You're signed in. Welcome!</div>}
          {params.commented && <div className="notice" role="status">Your comment has been added.</div>}
          {params.updated && <div className="notice" role="status">{params.updated === "comment" ? "Your comment has been updated." : params.updated === "photo" ? "Your post photo has been replaced." : params.updated === "photo-removed" ? "The photo has been removed from your post." : "Your post has been updated."}</div>}
          {params.deleted && <div className="notice" role="status">{params.deleted === "comment" ? "Your comment has been deleted." : "Your post has been deleted from the database."}</div>}
          {params.cleanup && <div className="notice" role="alert">Saved, but an old image could not be deleted. Contact support if it remains.</div>}
          {interactionLoadError && <div className="notice" role="alert">{interactionLoadError}</div>}

          <section className="composer home-composer">
            <div className="home-composer-heading">
              <Link href={`/home/member/${user.id}`} className="home-member-profile-avatar-link" aria-label={`View ${displayName} profile`}>
                {avatarUrls[user.id]
                  ? <img className="home-composer-avatar" src={avatarUrls[user.id]} alt={`${displayName} profile photo`} />
                  : <div className="home-composer-avatar home-composer-avatar-fallback" style={{ background: ownProfile?.avatar_color || "#8053ad" }} aria-hidden="true">{initialsFromName(displayName)}</div>}
              </Link>
              <div>
                  <div className="eyebrow">Share a moment</div>
              </div>
            </div>
            <CompressedImageForm action={createPost} className="reference-activity-composer-form">
              <label className="eyebrow post-caption-label" htmlFor="post-body">Caption</label>
              <textarea id="post-body" name="body" placeholder="Share something with your community..." maxLength={3000} aria-describedby="post-caption-help" />
              <p className="field-help" id="post-caption-help">Add a caption or share text only.</p>
              <div className="composer-bottom">
                <div className="composer-options">
                  <label className="photo-picker" htmlFor="post-photo" aria-label="Upload photo" title="Upload photo"><span aria-hidden="true">＋</span><span>Upload photo</span></label>
                  <input id="post-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
                  <select name="visibility" aria-label="Who can see this post">
                    <option value="public">Everyone</option>
                    <option value="friends">My friends</option>
                    <option value="private">Only me</option>
                  </select>
                </div>
                <button className="btn btn-primary" type="submit">Share update</button>
              </div>
              <p className="field-help">Aim for 1 MB per photo · 2 MB max.</p>
            </CompressedImageForm>
          </section>
          {params.posted && <div className="notice" role="status">{params.posted === "photo" ? "Your photo and post have been uploaded, saved and shared with your selected audience." : "Your post has been saved and shared with your selected audience."}</div>}
          {params.error && <div className="notice" role="alert">{params.error}</div>}

          <div id="community-feed" className="feed-heading home-feed-heading">
            <div><h2>Feed</h2></div>
            <Link href="/home/activity" className="home-view-all">View all <span aria-hidden="true">→</span></Link>
          </div>

          {postCandidateLoadError ? (
            <div className="module"><h3>Feed is temporarily unavailable</h3><p>Posts couldn't load. Please refresh.</p></div>
          ) : posts.length === 0 ? (
            <div className="empty-state"><div className="empty-symbol">✦</div><h3>Start the conversation.</h3><p>No posts yet. Share the first update.</p></div>
          ) : (
            <div className="feed-list">
              {posts.map((post) => {
                const author = profileById.get(post.author_id);
                const postComments = (commentsByPost[post.id] ?? []).slice(0, 3).reverse();
                const myReaction = myReactions[post.id];
                return (
                  <article className={`post-card ${styles.homePostCard}`} key={post.id}>
                    <div className="post-author">
                      <Link href={`/home/member/${post.author_id}`} className="home-member-profile-avatar-link" aria-label={`View ${author?.display_name || (post.author_id === user.id ? displayName : "member")} profile`}>
                        {avatarUrls[post.author_id]
                          ? <img className="avatar avatar-image" src={avatarUrls[post.author_id]} alt="" loading="lazy" decoding="async" />
                          : <div className="avatar" style={{ background: author?.avatar_color || "#345844" }}>{initialsFromName(author?.display_name || (post.author_id === user.id ? displayName : "Profile unavailable"))}</div>}
                      </Link>
                      <div><strong><Link href={`/home/member/${post.author_id}`} className="home-member-profile-name-link">{author?.display_name || (post.author_id === user.id ? displayName : "Profile unavailable")}</Link></strong><span>{post.created_at ? new Date(post.created_at).toLocaleString("en-ZM", { dateStyle: "medium", timeStyle: "short" }) : ""} · {post.visibility === "public" ? "Everyone" : post.visibility === "friends" ? "Friends" : "Only me"}</span></div>
                      {post.author_id === user.id && <ContentMoreMenu iconOnly fields={{ post_id: post.id }} edit={{ action: updatePost, value: post.body, label: "Edit post" }} deleteAction={deletePost} deleteLabel="Delete post" replacePhoto={{ action: replacePostPhoto, label: post.photo_path ? "Replace photo" : "Add photo" }} removePhoto={post.photo_path ? { action: removePostPhoto } : undefined} /> }
                    </div>
                    {post.body && <p className="post-body">{post.body}</p>}
                    {photoUrls[post.id] && <img className="post-photo" src={photoUrls[post.id]} alt="Photo shared with this post" loading="lazy" decoding="async" />}
                    <div className="post-interactions">
                      <PostReactionPicker
                        postId={post.id}
                        myReaction={myReaction}
                        reactionCount={reactionCounts[post.id] ?? 0}
                        action={toggleReaction}
                      />
                      <span className="comment-count">{commentCounts[post.id] ?? 0} comments</span>
                    </div>
                    {postComments.length > 0 && (
                      <div className="comment-list">
                        {postComments.map((comment) => {
                          const commenter = profileById.get(comment.author_id);
                          const commenterName = commenter?.display_name || (comment.author_id === user.id ? displayName : "Profile unavailable");
                          const commenterInitials = initialsFromName(commenterName);
                          return (
                            <div className="comment" key={comment.id}>
                              <Link href={`/home/member/${comment.author_id}`} className="home-member-profile-avatar-link" aria-label={`View ${commenterName} profile`}>
                                {avatarUrls[comment.author_id]
                                  ? <img className="comment-avatar avatar-image" src={avatarUrls[comment.author_id]} alt={`${commenterName} profile photo`} loading="lazy" decoding="async" />
                                  : <div className="comment-avatar comment-avatar-fallback" style={{ background: commenter?.avatar_color || "#8053ad" }} aria-hidden="true">{commenterInitials}</div>}
                              </Link>
                              <div className="comment-content">
                                <strong><Link href={`/home/member/${comment.author_id}`} className="home-member-profile-name-link">{commenterName}</Link></strong>
                                <p>{comment.body}</p>
                              </div>
                              {comment.author_id === user.id && <ContentMoreMenu iconOnly fields={{ comment_id: comment.id }} edit={{ action: updateComment, value: comment.body, label: "Edit comment", maxLength: 1000, rows: 3 }} deleteAction={deleteComment} deleteLabel="Delete comment" />}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <form action={createComment} className="comment-form">
                      <input type="hidden" name="post_id" value={post.id} />
                      <label className="sr-only" htmlFor={`comment-${post.id}`}>Write a comment</label>
                      <input id={`comment-${post.id}`} name="body" placeholder="Write a comment…" maxLength={1000} required />
                      <PendingIconButton className="text-action comment-submit-icon" label="Send comment">➤</PendingIconButton>
                    </form>
                    {post.author_id !== user.id && <ReportControl kind="post" targetId={post.id} />}
                  </article>
                );
              })}
            </div>
          )}

            </div>

            <aside className="reference-right-rail" aria-label="Discover community opportunities">
              <section className="reference-rail-card">
                <div className="reference-rail-heading">
                  <div><h2>Groups</h2></div>
                  <span aria-hidden="true" className="reference-rail-sparkle">✧</span>
                </div>
                {featuredGroups.length ? featuredGroups.slice(0, 3).map((group) => (
                  <Link className="reference-suggestion-row" href={"/home/groups/" + group.id} key={group.id}>
                    <span className="reference-suggestion-icon">{initialsFromName(group.name)}</span>
                    <span><strong>{group.name}</strong><small>{group.category || "Community group"}</small></span>
                    <span className="reference-suggestion-arrow" aria-hidden="true">＋</span>
                  </Link>
                )) : <p className="reference-rail-empty">No groups yet.</p>}
                <Link href="/home/groups" className="reference-rail-action">Explore all groups <span aria-hidden="true">→</span></Link>
              </section>
              <section className="reference-rail-card">
                <div className="reference-rail-heading">
                  <div><h2>Upcoming</h2></div>
                </div>
                {upcomingEvents.length ? upcomingEvents.slice(0, 2).map((event) => (
                  <Link className="reference-event-row" href={"/home/events#event-" + event.id} key={event.id}>
                    <span className="reference-event-date">
                      <strong>{new Date(event.starts_at).toLocaleDateString("en-ZM", { day: "2-digit" })}</strong>
                      <small>{new Date(event.starts_at).toLocaleDateString("en-ZM", { month: "short" }).toUpperCase()}</small>
                    </span>
                    <span><strong>{event.name}</strong><small>{[event.category, event.location].filter(Boolean).join(" · ") || "Community opportunity"}</small></span>
                  </Link>
                )) : <p className="reference-rail-empty">No upcoming activities.</p>}
                <Link href="/home/events" className="reference-rail-action">Explore Funzone <span aria-hidden="true">→</span></Link>
              </section>
              <section className="reference-community-cta">
                <span aria-hidden="true">✧</span>
                <blockquote>“Great communities are built by people who choose to grow together.”</blockquote>
                <small>THE TIZIBANE SPIRIT</small>
              </section>
            </aside>
          </div>
          <section className={dashboardStyles.discoverMore} aria-labelledby="discover-more-title">
            <div className={dashboardStyles.discoveryHeading}><div><span className={dashboardStyles.discoveryKicker}>FIND YOUR NEXT COMMUNITY MOMENT</span><h2 id="discover-more-title">DISCOVER MORE</h2></div></div>
            <nav className={dashboardStyles.discoverMoreRail} aria-label="Discover more TIZIBANE sections">
              {[
                { href: "/home/connect", label: "SPOTLIGHT", symbol: "✦", detail: "Stories & topics" },
                { href: "/home/people", label: "EXPLORE", symbol: "⌕", detail: "People & ideas" },
                { href: "/home/premium", label: "BUSINESS", symbol: "◇", detail: "Business hub" },
                { href: "/home/groups", label: "GROUPS", symbol: "◎", detail: "Find your people" },
                { href: "/home/events", label: "FUNZONE", symbol: "✧", detail: "Things to do" },
              ].map((item) => <Link href={item.href} className={dashboardStyles.discoverMoreItem} key={item.label}><span className={dashboardStyles.discoverMoreIcon} aria-hidden="true">{item.symbol}</span><strong>{item.label}</strong><small>{item.detail}</small></Link>)}
            </nav>
          </section>
        </div>
      </section>

    </main>
  );
}

