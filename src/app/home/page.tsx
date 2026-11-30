import { CommunityNavigation } from "@/components/community-navigation";
import { RoyaltyCopyright } from "@/components/royalty-copyright";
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
import { rankDiscoveryPosts } from "@/lib/member-discovery";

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
type HomeAnnouncement = { id: string; title: string; body: string; is_pinned: boolean; published_at: string | null };
type HomeStory = { id: string; author_id: string; caption: string; photo_path: string | null; created_at: string; expires_at: string };

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ posted?: string; commented?: string; error?: string; welcome?: string; updated?: string; deleted?: string; cleanup?: string }>;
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
    { data: preferenceRows },
    discoveryPreferencesResult,
    groupPreviewResult,
    eventPreviewResult,
    activityPreviewResult,
    announcementPreviewResult,
    storyPreviewResult,
    postResult,
  ] = await Promise.all([
    supabase.from("profiles").select("id,display_name,handle,avatar_path,avatar_color,initials,location").eq("id", user.id).maybeSingle(),
    supabase.from("member_preferences").select("member_id").eq("owner_id", user.id).eq("muted", true),
    supabase.from("member_discovery_preferences").select("interests,country").eq("user_id", user.id).maybeSingle(),
    supabase.from("groups").select("id,name,category,description,visibility").eq("visibility", "public").order("created_at", { ascending: false }).limit(3),
    supabase.from("events").select("id,name,category,location,starts_at,is_public").eq("is_public", true).gte("ends_at", new Date().toISOString()).order("starts_at", { ascending: true }).limit(2),
    supabase.from("community_activity").select("id,actor_id,event_type,target_type,target_id,created_at").order("created_at", { ascending: false }).limit(12),
    supabase.from("community_announcements").select("id,title,body,is_pinned,published_at").eq("status", "published").or("expires_at.is.null,expires_at.gt." + new Date().toISOString()).order("is_pinned", { ascending: false }).order("published_at", { ascending: false }).limit(2),
    supabase.from("stories").select("id,author_id,caption,photo_path,created_at,expires_at").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(120),
    supabase.from("posts").select("id,author_id,body,photo_path,visibility,created_at").order("created_at", { ascending: false }).limit(12),
  ]);
  const discoveryPreferences = discoveryPreferencesResult.data as { interests?: string[]; country?: string } | null;
  const displayName = String(
    ownProfile?.display_name || user.user_metadata?.display_name || user.email?.split("@")[0] || "Member",
  );
  const mutedMemberIds = new Set((preferenceRows ?? []).map((row) => row.member_id as string));
  const featuredGroups = (groupPreviewResult.data ?? []) as HomeGroup[];
  const upcomingEvents = (eventPreviewResult.data ?? []) as HomeEvent[];
  const recentActivity = ((activityPreviewResult.data ?? []) as HomeActivity[]).filter((item) => !item.actor_id || !mutedMemberIds.has(item.actor_id));
  const announcementPreviews = (announcementPreviewResult.data ?? []) as HomeAnnouncement[];
  // RLS applies the story audience rules; mirror the feed's mute preference here as well.
  const activeStories = ((storyPreviewResult.data ?? []) as HomeStory[])
    .filter((story) => !mutedMemberIds.has(story.author_id))
    .slice(0, 12);
  let posts = ((postResult.data ?? []) as Post[]).filter((post) => !mutedMemberIds.has(post.author_id));
  const postIds = posts.map((post) => post.id);

  let reactions: Reaction[] = [];
  let comments: Comment[] = [];
  let interactionLoadError = "";
  if (postIds.length) {
    const [reactionResult, commentResult] = await Promise.all([
      supabase.from("post_reactions").select("post_id,user_id,reaction").in("post_id", postIds),
      supabase.from("comments").select("id,post_id,author_id,body,created_at").in("post_id", postIds).order("created_at", { ascending: false }).limit(60),
    ]);
    if (reactionResult.error || commentResult.error) {
      interactionLoadError = "Some reactions or comments could not be loaded. Please refresh and try again.";
    }
    reactions = (reactionResult.data ?? []) as Reaction[];
    comments = (commentResult.data ?? []) as Comment[];
  }

  const profileIds = [...new Set([
    user.id,
    ...posts.map((post) => post.author_id),
    ...comments.map((comment) => comment.author_id),
    ...activeStories.map((story) => story.author_id),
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
  const myReactions: Record<string, string> = {};
  for (const reaction of reactions) {
    reactionCounts[reaction.post_id] = (reactionCounts[reaction.post_id] ?? 0) + 1;
    if (reaction.user_id === user.id) myReactions[reaction.post_id] = reaction.reaction;
  }
  const commentsByPost: Record<string, Comment[]> = {};
  for (const comment of comments) {
    (commentsByPost[comment.post_id] ??= []).push(comment);
  }

  posts = rankDiscoveryPosts(posts, {
    interests: discoveryPreferences?.interests,
    country: discoveryPreferences?.country,
    location: ownProfile?.location,
    reactions,
    comments,
    memberId: user.id,
  });

  const photoUrls: Record<string, string> = {};
  const avatarUrls: Record<string, string> = {};
  // Sign every feed image in one Storage request instead of issuing a request
  // for each post photo and member avatar on slower mobile connections.
  const imagePaths = [...new Set([
    ...posts.map((post) => post.photo_path),
    ...activeStories.map((story) => story.photo_path),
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
          <form action="/home/people" method="get" role="search" className="reference-search"><span aria-hidden="true">⌕</span><input name="q" type="search" placeholder="Search TIZIBANE" aria-label="Search members" /></form>
          <div className="reference-top-actions">
            <Link href="/home/notifications" aria-label="Notifications" title="Notifications" className="reference-top-action">
              <svg className="reference-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>
            </Link>
            <Link href="/home/messages" aria-label="Messages" title="Messages" className="reference-top-action">
              <svg className="reference-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 8.7 8.7 0 0 1-4-.98L3 21l1.98-5.5A8.7 8.7 0 0 1 4 11.5 8.5 8.5 0 1 1 21 11.5Z"/><path d="M8 11.5h.01M12.5 11.5h.01M17 11.5h.01"/></svg>
            </Link>
            <Link href="/home/profile" className="reference-top-avatar" aria-label="Your profile">{avatarUrls[user.id] ? <img src={avatarUrls[user.id]} alt="" /> : initialsFromName(displayName)}</Link>
          </div>
        </header>
        <div className="app-content community-home-page">
          <section className="reference-stories-strip" aria-label="Community stories">
            <div className="reference-strip-heading"><div><span className="eyebrow">MOMENTS FROM YOUR COMMUNITY</span><h2>Stories</h2></div><Link href="/home/stories">View all <span aria-hidden="true">↗</span></Link></div>
            <div className="reference-story-list">
              <Link className="reference-story-tile reference-add-story" href="/home/stories"><span className="reference-story-add">＋</span><strong>Add Story</strong></Link>
              {activeStories.slice(0, 6).map((story) => {
                const author = profileById.get(story.author_id);
                return <Link className="reference-story-tile" href="/home/stories" key={story.id} aria-label={`Open story by ${author?.display_name || "TIZIBANE member"}`}>
                  <span className="reference-story-ring">{avatarUrls[story.author_id] ? <img src={avatarUrls[story.author_id]} alt="" loading="lazy" /> : <span>{initialsFromName(author?.display_name || "Member")}</span>}</span>
                  <strong>{author?.display_name || "Member"}</strong>
                </Link>;
              })}
              {!activeStories.length && <p className="reference-stories-empty">Your community's latest moments will appear here.</p>}
            </div>
          </section>
          <div className="reference-home-columns">
            <div className="reference-feed-column">
          <section className={`welcome welcome-home home-welcome-compact${avatarUrls[user.id] ? " home-welcome-has-photo" : " home-welcome-no-photo"}`}>
            {avatarUrls[user.id] && (
              <img
                className="home-welcome-photo"
                src={avatarUrls[user.id]}
                alt=""
                aria-hidden="true"
                fetchPriority="high"
                decoding="async"
              />
            )}
            <div className="home-welcome-copy">
              <h1 className="tizibane-welcome-title"><span className="tizibane-flourish-letter" aria-hidden="true">W</span><span className="tizibane-welcome-script">elcome Back</span><span className="tizibane-welcome-name">{displayName}</span></h1>
              <p>Connect. Belong. Grow.</p>
            </div>
          </section>
          <nav className="home-quick-actions home-quick-actions-below" aria-label="Quick community actions">
            <Link href="/home/people" className="home-quick-action home-quick-action-primary">
              <svg className="home-quick-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 8v6m-3-3h6"/></svg>
              <span>People</span>
            </Link>
            <Link href="/home/connect" className="home-quick-action">
              <svg className="home-quick-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 14.6 9.4 21.2 12l-6.6 2.6L12 21.2l-2.6-6.6L2.8 12l6.6-2.6L12 2.8Z"/><path d="m19 2 .8 2.2L22 5l-2.2.8L19 8l-.8-2.2L16 5l2.2-.8L19 2Z"/></svg>
              <span>Spotlight</span>
            </Link>
            <Link href="/home/events" className="home-quick-action">
              <svg className="home-quick-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>
              <span>Events</span>
            </Link>
            <Link href="/home/messages" className="home-quick-action" aria-label="Open Messages">
              <svg className="home-quick-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 8.7 8.7 0 0 1-4-.98L3 21l1.98-5.5A8.7 8.7 0 0 1 4 11.5 8.5 8.5 0 1 1 21 11.5Z"/><path d="M8 11.5h.01M12.5 11.5h.01M17 11.5h.01"/></svg>
              <span>Messages</span>
            </Link>
          </nav>

          {params.welcome && <div className="notice" role="status">Logged in successfully. Welcome to TIZIBANE!</div>}
          {params.commented && <div className="notice" role="status">Your comment has been added.</div>}
          {params.updated && <div className="notice" role="status">{params.updated === "comment" ? "Your comment has been updated." : params.updated === "photo" ? "Your post photo has been replaced." : params.updated === "photo-removed" ? "The photo has been removed from your post." : "Your post has been updated."}</div>}
          {params.deleted && <div className="notice" role="status">{params.deleted === "comment" ? "Your comment has been deleted." : "Your post has been deleted from the database."}</div>}
          {params.cleanup && <div className="notice" role="alert">The content was saved, but an old image could not be cleared from storage. Please contact support if it remains visible in storage.</div>}
          {interactionLoadError && <div className="notice" role="alert">{interactionLoadError}</div>}

          <section className="home-announcement-strip" aria-labelledby="home-announcements-title">
            <div className="home-announcement-mark" aria-hidden="true">✦</div>
            <div className="home-announcement-content">
              <div className="home-announcement-copy">
                <span className="eyebrow">OFFICIAL COMMUNITY NOTICES</span>
                <h2 id="home-announcements-title">Announcements</h2>
              </div>
              <div className="home-announcement-preview">
                {announcementPreviews.length ? announcementPreviews.map((notice) => (
                  <Link href="/home/announcements" className="home-announcement-link" key={notice.id}>
                    {notice.is_pinned && <span className="home-pinned-label">PINNED</span>}
                    <strong>{notice.title}</strong>
                    <span>{notice.body.length > 110 ? notice.body.slice(0, 110) + "…" : notice.body}</span>
                  </Link>
                )) : <p>Official TIZIBANE updates will appear here when published by an administrator.</p>}
              </div>
              <Link href="/home/announcements" className="home-view-all">View announcements ↗</Link>
            </div>
          </section>

          <section className="composer home-composer">
            <div className="home-composer-heading">
              <Link href={`/home/member/${user.id}`} className="home-member-profile-avatar-link" aria-label={`View ${displayName} profile`}>
                {avatarUrls[user.id]
                  ? <img className="home-composer-avatar" src={avatarUrls[user.id]} alt={`${displayName} profile photo`} />
                  : <div className="home-composer-avatar home-composer-avatar-fallback" style={{ background: ownProfile?.avatar_color || "#8053ad" }} aria-hidden="true">{initialsFromName(displayName)}</div>}
              </Link>
              <div>
                <div className="home-section-kicker">YOUR VOICE</div>
                <div className="eyebrow">Start a conversation</div>
              </div>
            </div>
            <CompressedImageForm action={createPost}>
              <label className="eyebrow post-caption-label" htmlFor="post-body">Post description</label>
              <textarea id="post-body" name="body" placeholder="Tell the community what this photo is about, share a story or write an update…" maxLength={3000} aria-describedby="post-caption-help" />
              <p className="field-help" id="post-caption-help">Your description will appear above the photo. You can also share a text-only update.</p>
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
              <p className="field-help">Photos are optimized toward 1 MB · Maximum 2 MB after optimization.</p>
            </CompressedImageForm>
          </section>
          {params.posted && <div className="notice" role="status">{params.posted === "photo" ? "Your photo and post have been uploaded, saved and shared with your selected audience." : "Your post has been saved and shared with your selected audience."}</div>}
          {params.error && <div className="notice" role="alert">{params.error}</div>}

          <div className="feed-heading home-feed-heading">
            <div><span className="eyebrow">CONTENT YOU MIGHT BE INTERESTED IN</span><h2>What's happening</h2></div>
            <span className="muted">Based on your interests, location, country and community activity</span>
          </div>

          {postResult.error ? (
            <div className="module"><h3>Feed is temporarily unavailable</h3><p>We could not load community posts right now. Please refresh in a moment.</p></div>
          ) : posts.length === 0 ? (
            <div className="empty-state"><div className="empty-symbol">✦</div><h3>Your community starts here.</h3><p>There are no posts to show yet. Share the first update and start a conversation.</p></div>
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
                      {post.author_id === user.id && <ContentMoreMenu fields={{ post_id: post.id }} edit={{ action: updatePost, value: post.body, label: "Edit post" }} deleteAction={deletePost} deleteLabel="Delete post" replacePhoto={{ action: replacePostPhoto, label: post.photo_path ? "Replace photo" : "Add photo" }} removePhoto={post.photo_path ? { action: removePostPhoto } : undefined} /> }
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
                      <span className="comment-count">{commentsByPost[post.id]?.length ?? 0} comments</span>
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
                              {comment.author_id === user.id && <ContentMoreMenu fields={{ comment_id: comment.id }} edit={{ action: updateComment, value: comment.body, label: "Edit comment", maxLength: 1000, rows: 3 }} deleteAction={deleteComment} deleteLabel="Delete comment" />}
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
          <section className="home-discovery-grid" aria-label="Discover more of TIZIBANE">
            <div className="home-mini-section">
              <div className="home-mini-heading"><div><span className="eyebrow">FIND YOUR CIRCLE</span><h2>Featured groups</h2></div><Link href="/home/groups" className="home-view-all">See all <span aria-hidden="true">↗</span></Link></div>
              {featuredGroups.length ? <div className="home-group-preview-list">{featuredGroups.map((group) => <Link className="home-group-preview" href={"/home/groups/" + group.id} key={group.id}><span className="home-preview-icon" aria-hidden="true">◈</span><span className="home-preview-copy"><strong>{group.name}</strong><small>{group.category || "Community"}</small></span><span className="home-preview-arrow" aria-hidden="true">›</span></Link>)}</div> : <p className="home-empty-preview">Public groups will appear here as the community grows.</p>}
            </div>
            <div className="home-mini-section">
              <div className="home-mini-heading"><div><span className="eyebrow">SAVE THE DATE</span><h2>Coming up</h2></div><Link href="/home/events" className="home-view-all">See all <span aria-hidden="true">↗</span></Link></div>
              {upcomingEvents.length ? <div className="home-event-preview-list">{upcomingEvents.map((event) => <Link className="home-event-preview" href="/home/events" key={event.id}><span className="home-event-date"><strong>{new Date(event.starts_at).toLocaleDateString("en-ZM", { day: "2-digit" })}</strong><small>{new Date(event.starts_at).toLocaleDateString("en-ZM", { month: "short" })}</small></span><span className="home-preview-copy"><strong>{event.name}</strong><small>{event.category || "Community"}{event.location ? " · " + event.location : ""}</small></span><span className="home-preview-arrow" aria-hidden="true">›</span></Link>)}</div> : <p className="home-empty-preview">New community events will show up here.</p>}
            </div>
          </section>

          <section className="home-recent-activity">
            <div className="home-mini-heading"><div><span className="eyebrow">THE COMMUNITY PULSE</span><h2>Recent activity</h2></div><Link href="/home/activity" className="home-view-all">View all <span aria-hidden="true">↗</span></Link></div>
            {recentActivity.length ? <div className="home-activity-list">{recentActivity.slice(0, 3).map((item) => <div className="home-activity-item" key={item.id}><span className="home-activity-dot" aria-hidden="true">•</span><span>{item.event_type === "public_post" ? "A member shared a public discussion" : item.event_type === "public_comment" ? "A member joined a public discussion" : item.event_type === "public_reaction" ? "A member reacted to a public discussion" : item.event_type === "public_group_created" ? "A new public group was created" : item.event_type === "public_event_created" ? "A public community event was created" : "A member responded to a public event"}</span><time>{new Date(item.created_at).toLocaleDateString("en-ZM", { day: "numeric", month: "short" })}</time></div>)}</div> : <p className="home-empty-preview">Public community activity will appear here as members share and connect.</p>}
          </section>

          <p className="muted home-account-note">Signed in as {user.email} · Your feed is loaded from the shared TIZIBANE database.</p>
            </div>
            <aside className="reference-story-viewer" aria-label="Story spotlight">
              {activeStories.length ? (() => {
                const story = activeStories[0];
                const author = profileById.get(story.author_id);
                return <Link href="/home/stories" className="reference-story-spotlight" aria-label="Open community stories">
                  {storyPhotoUrls[story.id] ? <img className="reference-story-background" src={storyPhotoUrls[story.id]} alt="" loading="lazy" /> : <span className="reference-story-background reference-story-no-photo" />}
                  <span className="reference-story-shade" />
                  <span className="reference-story-progress" aria-hidden="true"><i /></span>
                  <span className="reference-story-author">{avatarUrls[story.author_id] ? <img src={avatarUrls[story.author_id]} alt="" /> : <span className="reference-story-author-fallback">{initialsFromName(author?.display_name || "Member")}</span>}<span><strong>{author?.display_name || "TIZIBANE member"}</strong><small>Community story</small></span></span>
                  <span className="reference-story-caption">{story.caption || "A moment shared with the community"}</span>
                  <span className="reference-story-open">View stories <span aria-hidden="true">↗</span></span>
                </Link>;
              })() : <div className="reference-story-empty"><span className="reference-story-empty-icon">✦</span><strong>Your community, in the moment.</strong><p>Photo stories shared by members will appear here.</p><Link href="/home/stories">Create a story</Link></div>}
            </aside>
          </div>
          <RoyaltyCopyright />
        </div>
      </section>
      <aside className="reference-right-rail" aria-label="Your community overview">
        <section className="reference-profile-card">
          <div className="reference-profile-heading">
            {avatarUrls[user.id] ? <img src={avatarUrls[user.id]} alt="" /> : <span>{initialsFromName(displayName)}</span>}
            <div><strong>{displayName}</strong><small>{ownProfile?.handle ? `@${ownProfile.handle}` : "TIZIBANE member"}</small></div>
          </div>
          <p>{ownProfile?.location || "Your community profile"}</p>
          <Link href="/home/profile">View your profile <span aria-hidden="true">↗</span></Link>
        </section>
        <section className="reference-rail-card">
          <div className="reference-rail-heading"><h2>Trending in Community</h2><Link href="/home/activity">See all</Link></div>
          {recentActivity.length ? recentActivity.slice(0, 3).map((item) => <div className="reference-trend-row" key={item.id}><span className="reference-trend-icon">✦</span><span><strong>{item.event_type === "public_post" ? "New community post" : item.event_type === "public_comment" ? "Community conversation" : item.event_type === "public_reaction" ? "Member reaction" : item.event_type === "public_group_created" ? "New community group" : item.event_type === "public_event_created" ? "New community event" : "Community update"}</strong><small>{new Date(item.created_at).toLocaleDateString("en-ZM", { day: "numeric", month: "short" })}</small></span></div>) : <p className="reference-rail-empty">Community activity will appear here.</p>}
        </section>
        <section className="reference-rail-card">
          <div className="reference-rail-heading"><h2>Suggested for you</h2><Link href="/home/groups">See all</Link></div>
          {featuredGroups.length ? featuredGroups.slice(0, 3).map((group) => <Link className="reference-suggestion-row" href={`/home/groups/${group.id}`} key={group.id}><span className="reference-suggestion-icon">◈</span><span><strong>{group.name}</strong><small>{group.category || "Community"}</small></span><span className="reference-suggestion-arrow">↗</span></Link>) : <p className="reference-rail-empty">Public groups will appear here as members create them.</p>}
        </section>
        <section className="reference-rail-card">
          <div className="reference-rail-heading"><h2>Coming up</h2><Link href="/home/events">See all</Link></div>
          {upcomingEvents.length ? upcomingEvents.slice(0, 2).map((event) => <Link className="reference-event-row" href="/home/events" key={event.id}><span className="reference-event-date"><strong>{new Date(event.starts_at).toLocaleDateString("en-ZM", { day: "2-digit" })}</strong><small>{new Date(event.starts_at).toLocaleDateString("en-ZM", { month: "short" })}</small></span><span><strong>{event.name}</strong><small>{event.location || event.category || "Community event"}</small></span></Link>) : <p className="reference-rail-empty">New community events will appear here.</p>}
        </section>
        <section className="reference-community-cta"><span aria-hidden="true">♧</span><strong>Find your people</strong><p>Join communities that inspire you.</p><Link href="/home/groups">Explore Communities</Link></section>
      </aside>
    </main>
  );
}

