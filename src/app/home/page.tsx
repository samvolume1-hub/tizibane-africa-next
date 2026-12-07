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
  ] = await Promise.all([
    supabase.from("profiles").select("id,display_name,handle,avatar_path,avatar_color,initials,location,bio").eq("id", user.id).maybeSingle(),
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
  ]);
  const discoveryPreferences = discoveryPreferencesResult.data as { interests?: string[]; country?: string } | null;
  const displayName = String(
    ownProfile?.display_name || user.user_metadata?.display_name || user.email?.split("@")[0] || "Member",
  );
  const mutedMemberIds = new Set((preferenceResult.data ?? []).map((row) => row.member_id as string));
  const featuredGroups = (groupPreviewResult.data ?? []) as HomeGroup[];
  const blockedIds = new Set((blockedPeopleResult.data ?? []).map((row) => row.blocked_id as string));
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
    <main className="app-layout">
      <CommunityNavigation active="home" />

      <section className="app-main">
        <header className="topbar reference-topbar">
          <h1>Community</h1>
          <form action="/home/people" method="get" role="search" className="reference-search"><span aria-hidden="true">⌕</span><input name="q" type="search" placeholder="Search TIZIBANE" aria-label="Search members" defaultValue={params.q ?? ""} /></form>

        </header>
        <div className="app-content community-home-page">
          <section className="reference-stories-strip" aria-label="Community stories">
            <div className="reference-strip-heading"><div><span className="eyebrow">COMMUNITY MOMENTS</span><h2>Stories</h2></div><Link href="/home/stories">View all <span aria-hidden="true">↗</span></Link></div>
            <div className="reference-story-list">
              <Link className="reference-story-tile reference-add-story" href="/home/stories" aria-label="Add story"><span className="reference-story-add" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" focusable="false"><path d="M3.25 8.25a1.75 1.75 0 0 1 1.75-1.75h3.1l1.55-2h4.7l1.55 2H19a1.75 1.75 0 0 1 1.75 1.75v9.5A1.75 1.75 0 0 1 19 19.5H5a1.75 1.75 0 0 1-1.75-1.75z" /><circle cx="12" cy="13" r="3.25" /></svg></span></Link>
              {activeStories.slice(0, 6).map((story) => {
                const author = profileById.get(story.author_id);
                return <Link className="reference-story-tile" href={`/home/stories#story-${story.id}`} key={story.id} aria-label={`Open story by ${author?.display_name || "TIZIBANE member"}`}>
                  <span className="reference-story-ring">{avatarUrls[story.author_id] ? <img src={avatarUrls[story.author_id]} alt="" loading="lazy" /> : <span>{initialsFromName(author?.display_name || "Member")}</span>}</span>
                  <strong>{author?.display_name || "Member"}</strong>
                </Link>;
              })}
              {storyPreviewResult.error ? <p className="reference-stories-empty" role="status">Stories are temporarily unavailable.</p> : !activeStories.length && <p className="reference-stories-empty">Stories will appear here.</p>}
            </div>
          </section>
          <section className={dashboardStyles.hero} aria-labelledby="community-hero-title">
            <div className={dashboardStyles.heroCopy}>
              <span className={dashboardStyles.kicker}>WELCOME TO TIZIBANE</span>
              <h2 className={dashboardStyles.heroTitle} id="community-hero-title">Together, we build<br /><em>something greater.</em></h2>
              <p className={dashboardStyles.heroDescription}>Welcome back, {displayName}. A place for meaningful connections, shared experiences and opportunities across Africa.</p>
              <Link href="/home/people" className={dashboardStyles.heroAction}>Discover your community <span aria-hidden="true">↗</span></Link>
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
          <section className={dashboardStyles.metrics} aria-label="Your community overview">
            <Link href="/home/people" className={dashboardStyles.metric}>
              <span className={dashboardStyles.metricTop}>
                <span className={dashboardStyles.metricIcon} aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg></span>
                <span className={dashboardStyles.metricArrow} aria-hidden="true">↗</span>
              </span>
              <span className={dashboardStyles.metricValue}>{acceptedConnectionIds.length.toLocaleString("en-ZM")}</span>
              <strong>Connections</strong>
              <small>Accepted connections</small>
            </Link>
            <Link href="#community-feed" className={dashboardStyles.metric}>
              <span className={dashboardStyles.metricTop}>
                <span className={dashboardStyles.metricIcon} aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5M10 13h6M10 17h6" /></svg></span>
                <span className={dashboardStyles.metricArrow} aria-hidden="true">↗</span>
              </span>
              <span className={dashboardStyles.metricValue}>{posts.length.toLocaleString("en-ZM")}</span>
              <strong>Recent posts</strong>
              <small>Currently loaded in your feed</small>
            </Link>
            <Link href="/home/stories" className={dashboardStyles.metric}>
              <span className={dashboardStyles.metricTop}>
                <span className={dashboardStyles.metricIcon} aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></svg></span>
                <span className={dashboardStyles.metricArrow} aria-hidden="true">↗</span>
              </span>
              <span className={dashboardStyles.metricValue}>{activeStories.length.toLocaleString("en-ZM")}</span>
              <strong>Active stories</strong>
              <small>Shared by the community</small>
            </Link>
            <Link href="/home/events" className={dashboardStyles.metric}>
              <span className={dashboardStyles.metricTop}>
                <span className={dashboardStyles.metricIcon} aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18M8 14h3" /></svg></span>
                <span className={dashboardStyles.metricArrow} aria-hidden="true">↗</span>
              </span>
              <span className={dashboardStyles.metricValue}>{upcomingEvents.length.toLocaleString("en-ZM")}</span>
              <strong>Coming up</strong>
              <small>Featured upcoming events</small>
            </Link>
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
                <div className="home-section-kicker">YOUR VOICE</div>
                <div className="eyebrow">Share a moment</div>
              </div>
            </div>
            <CompressedImageForm action={createPost}>
              <label className="eyebrow post-caption-label" htmlFor="post-body">Caption</label>
              <textarea id="post-body" name="body" placeholder="Share a moment or update…" maxLength={3000} aria-describedby="post-caption-help" />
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
            <div><span className="eyebrow">FOR YOU</span><h2>What's happening</h2></div>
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
            <aside className="reference-story-viewer" aria-label="Story spotlight">
              {storyPreviewResult.error ? <div className="reference-story-empty" role="status"><span className="reference-story-empty-icon" aria-hidden="true">✦</span><strong>Stories are temporarily unavailable.</strong><p>Please try again in a moment.</p></div> : activeStories.length ? (() => {
                const story = activeStories[0];
                const author = profileById.get(story.author_id);
                return <Link href={`/home/stories#story-${story.id}`} className="reference-story-spotlight" aria-label={`Open story by ${author?.display_name || "TIZIBANE member"}`}>
                  {storyPhotoUrls[story.id] ? <img className="reference-story-background" src={storyPhotoUrls[story.id]} alt="" loading="lazy" /> : <span className="reference-story-background reference-story-no-photo" />}
                  <span className="reference-story-shade" />
                  <span className="reference-story-progress" aria-hidden="true"><i /></span>
                  <span className="reference-story-author">{avatarUrls[story.author_id] ? <img src={avatarUrls[story.author_id]} alt="" /> : <span className="reference-story-author-fallback">{initialsFromName(author?.display_name || "Member")}</span>}<span><strong>{author?.display_name || "TIZIBANE member"}</strong><small>Community story</small></span></span>
                  <span className="reference-story-caption">{story.caption || "A moment shared with the community"}</span>
                  <span className="reference-story-open">View stories <span aria-hidden="true">↗</span></span>
                </Link>;
              })() : <div className="reference-story-empty"><span className="reference-story-empty-icon">✦</span><strong>Community moments.</strong><p>Member stories will appear here.</p></div>}
            </aside>
          </div>
        </div>
      </section>
      <aside className="reference-right-rail" aria-label="Your community overview">
        <section className="reference-profile-card">
          <div className="reference-profile-heading">
            {avatarUrls[user.id] ? <img src={avatarUrls[user.id]} alt="" /> : <span>{initialsFromName(displayName)}</span>}
            <div><strong>{displayName}</strong><small>{ownProfile?.handle ? `@${ownProfile.handle}` : "TIZIBANE member"}</small></div>
          </div>
          <p>{ownProfile?.location || "Your community profile"}</p>
        </section>
        <section className="reference-rail-card">
          <div className="reference-rail-heading"><h2>Trending</h2><Link href="/home/activity">See all</Link></div>
          {recentActivity.length ? recentActivity.slice(0, 3).map((item) => <div className="reference-trend-row" key={item.id}><span className="reference-trend-icon">✦</span><span><strong>{item.event_type === "public_post" ? "New community post" : item.event_type === "public_comment" ? "Community conversation" : item.event_type === "public_reaction" ? "Member reaction" : item.event_type === "public_group_created" ? "New community group" : item.event_type === "public_event_created" ? "New community event" : "Community update"}</strong><small>{new Date(item.created_at).toLocaleDateString("en-ZM", { day: "numeric", month: "short" })}</small></span></div>) : <p className="reference-rail-empty">Activity will appear here.</p>}
        </section>
        <section className="reference-rail-card">
          <div className="reference-rail-heading"><h2>People you may know</h2><Link href="/home/people">See all</Link></div>
          {!suggestionsAvailable ? <p className="reference-rail-empty" role="status">People suggestions are temporarily unavailable.</p> : suggestedPeople.length ? suggestedPeople.map((person) => <Link className="reference-suggestion-row reference-person-suggestion" href={`/home/member/${person.id}`} key={person.id}>
            {person.avatar_path && signedUrlByPath.get(person.avatar_path) ? <img className="reference-suggestion-avatar" src={signedUrlByPath.get(person.avatar_path)!} alt="" loading="lazy" /> : <span className="reference-suggestion-icon">{person.initials || initialsFromName(person.display_name)}</span>}
            <span><strong>{person.display_name || "TIZIBANE member"}</strong><small>{person.handle ? `@${person.handle}` : person.location || "Community member"}</small></span><span className="reference-suggestion-arrow">↗</span>
          </Link>) : <p className="reference-rail-empty">New people will appear here as they join.</p>}
        </section>
        <section className="reference-rail-card">
          <div className="reference-rail-heading"><h2>Coming up</h2><Link href="/home/events">See all</Link></div>
          {upcomingEvents.length ? upcomingEvents.slice(0, 2).map((event) => <Link className="reference-event-row" href={"/home/events#event-" + event.id} key={event.id}><span className="reference-event-date"><strong>{new Date(event.starts_at).toLocaleDateString("en-ZM", { day: "2-digit" })}</strong><small>{new Date(event.starts_at).toLocaleDateString("en-ZM", { month: "short" })}</small></span><span><strong>{event.name}</strong><small>{event.location || event.category || "Community event"}</small></span></Link>) : <p className="reference-rail-empty">Events will appear here.</p>}
        </section>
      </aside>
    </main>
  );
}

