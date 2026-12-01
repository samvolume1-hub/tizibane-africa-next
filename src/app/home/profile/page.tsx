import { CommunityNavigation } from "@/components/community-navigation";
import { PendingIconButton } from "@/components/pending-icon-button";
import { RoyaltyCopyright } from "@/components/royalty-copyright";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { updateProfile, replaceProfileImage, removeProfileImage } from "../profile-actions";
import { CompressedImageForm } from "@/components/compressed-image-form";
import { ConfirmActionForm } from "@/components/confirm-action-form";
import discoveryStyles from "./profile-discovery.module.css";

const INTEREST_OPTIONS = [
  "Music", "Sports", "Business & Entrepreneurship", "Politics & Current Affairs",
  "Technology", "Education & Learning", "Arts & Culture", "Community & Local Events",
  "Health & Wellness", "Travel & Tourism", "Agriculture", "Gaming", "Food & Cooking",
  "Fashion & Beauty", "Relationships & Family",
] as const;

type Profile = {
  id: string;
  display_name: string;
  bio: string;
  avatar_path: string | null;
  cover_path?: string | null;
  visibility: "public" | "members" | "friends" | "private";
  location: string;
  initials: string;
  handle?: string | null;
};
type ProfilePost = { id: string; body: string; photo_path: string | null; created_at: string };
type ProfileStory = { id: string; caption: string; photo_path: string | null; created_at: string };

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; removed?: string; cleanup?: string; image?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("profiles")
    .select("id,display_name,handle,bio,avatar_path,cover_path,visibility,location,initials")
    .eq("id", user.id)
    .maybeSingle();

  const profile = data as Profile | null;
  const [discoveryPreferencesResult, postCountResult, storyCountResult, recentPostsResult, recentStoriesResult] = await Promise.all([
    supabase.from("member_discovery_preferences").select("interests,country,interests_discoverable").eq("user_id", user.id).maybeSingle(),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("author_id", user.id),
    supabase.from("stories").select("id", { count: "exact", head: true }).eq("author_id", user.id),
    supabase.from("posts").select("id,body,photo_path,created_at").eq("author_id", user.id).order("created_at", { ascending: false }).limit(9),
    supabase.from("stories").select("id,caption,photo_path,created_at").eq("author_id", user.id).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(6),
  ]);
  const discoveryPreferences = discoveryPreferencesResult.data;
  const selectedInterests = new Set((discoveryPreferences?.interests ?? []) as string[]);
  const postCount = postCountResult.count;
  const storyCount = storyCountResult.count;
  const recentPosts = (recentPostsResult.data ?? []) as ProfilePost[];
  const recentStories = (recentStoriesResult.data ?? []) as ProfileStory[];
  const profileName = profile?.display_name || String(user.user_metadata?.display_name || user.email?.split("@")[0] || "Member");
  const profileInitials = profileName.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase() || "M";
  const profileImagePaths = [...new Set([...recentPosts.map((post) => post.photo_path), ...recentStories.map((story) => story.photo_path)].filter((path): path is string => Boolean(path)))];
  const { data: profileImages } = profileImagePaths.length ? await supabase.storage.from("community-photos").createSignedUrls(profileImagePaths, 3600) : { data: [] };
  const profileImageUrlByPath = new Map((profileImages ?? []).map((image) => [image.path, image.signedUrl]));
  let avatarUrl: string | null = null;
  if (profile?.avatar_path) {
    const { data: signed } = await supabase.storage
      .from("community-photos")
      .createSignedUrl(profile.avatar_path, 60 * 60);
    avatarUrl = signed?.signedUrl ?? null;
  }

  return (
    <main className="app-layout profile-page">
      <CommunityNavigation active="profile" />
      <section className="app-main">
        <header className="topbar"><Link href="/home" className="back-link">← Community home</Link><span className="muted">ACCOUNT PROFILE</span></header>
        <div className="app-content">
          <section className="profile-cover-preview profile-cover-shared profile-page-hero social-profile-cover-shell" aria-label="My Profile">
            {avatarUrl ? <img src={avatarUrl} alt="Profile hero" className="profile-cover-image" /> : <div className="profile-cover-placeholder" />}
            <div className="profile-page-hero-title social-profile-page-title"><h1>{profileName}</h1><p>{profile?.handle ? `@${profile.handle}` : "TIZIBANE member"}</p></div>
          </section>
          {params.saved && <div className="notice" role="status">Your profile has been saved.</div>}
          {params.removed && <div className="notice" role="status">Your selected profile image has been removed.</div>}
          {params.cleanup && <div className="notice" role="alert">Your profile was updated, but an old image could not be cleared from storage. Please contact support.</div>}
          {params.error && <div className="notice" role="alert">{params.error}</div>}
          {!profile && <div className="notice" role="alert">Your member profile is still being created. Please refresh this page in a moment.</div>}
          <section className="profile-editor social-profile-editor">
            <div className="profile-preview social-profile-preview">
              {avatarUrl ? <img src={avatarUrl} alt="Your profile" className="profile-avatar-image" /> : <div className="profile-avatar-fallback">{profileInitials}</div>}
              <div className="social-profile-identity-copy">
                <strong>{profileName}</strong>
                <span>{profile?.handle ? `@${profile.handle}` : profile?.location || "TIZIBANE member"}</span>
                <small>{profile?.bio || "A place to share your story and connect with your community."}</small>
              </div>
            </div>
            <details className="social-profile-edit-details">
              <summary>Update profile photo</summary>
              <div className="profile-image-controls profile-avatar-controls">
                <CompressedImageForm action={replaceProfileImage} className="profile-direct-upload" confirmMessage={avatarUrl || profile?.cover_path ? "Your new photo will replace the current one. The old photo will be deleted only after the new photo has been saved successfully." : undefined}>
                  <input type="hidden" name="image_kind" value="avatar" />
                  <label className="btn profile-image-picker">{avatarUrl ? "Choose new photo" : "Upload profile photo"}<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required /></label>
                  <button className="btn btn-primary" type="submit">Save photo</button>
                </CompressedImageForm>
                {avatarUrl && <details className="profile-remove-confirm"><summary>Remove photo</summary><ConfirmActionForm action={removeProfileImage} className="profile-remove-form" confirmTitle="Remove profile photo?" confirmYesLabel="Yes, remove" confirmMessage="This removes your photo from your profile and Home Feed hero. This action cannot be undone."><input type="hidden" name="image_kind" value="avatar" /><button className="btn profile-remove-button" type="submit">Confirm removal</button></ConfirmActionForm></details>}
              </div>
            </details>
            <nav className="social-profile-tabs" aria-label="Profile sections"><a href="#profile-posts">Posts</a><a href="#profile-stories">Stories</a><a href="#profile-about">About</a></nav>
            <div className="social-profile-stats" aria-label="Profile activity"><div><strong>{postCount ?? 0}</strong><span>Posts shared</span></div><div><strong>{storyCount ?? 0}</strong><span>Stories shared</span></div><div><strong>{selectedInterests.size}</strong><span>Interests</span></div></div>
            <section id="profile-about" className="social-profile-about"><span className="eyebrow">ABOUT</span><p>{profile?.bio || "This member has not added a bio yet."}</p><small>{profile?.location || "Location not shared"}</small></section>
            <section id="profile-posts" className="social-profile-content">
              <div className="feed-heading"><div><span className="eyebrow">RECENT ACTIVITY</span><h2>Posts</h2></div></div>
              {recentPosts.length ? <div className="social-profile-post-grid">{recentPosts.map((post) => <article className="social-profile-post" key={post.id}>{post.photo_path && profileImageUrlByPath.get(post.photo_path) ? <img src={profileImageUrlByPath.get(post.photo_path)!} alt="Photo from your post" loading="lazy" /> : <div className="social-profile-post-text">{post.body || "Shared a moment with the community"}</div>}<small>{new Date(post.created_at).toLocaleDateString("en-ZM",{day:"numeric",month:"short",year:"numeric"})}</small></article>)}</div> : <p className="reference-rail-empty">Your posts will appear here when you share with the community.</p>}
            </section>
            <section id="profile-stories" className="social-profile-content">
              <div className="feed-heading"><div><span className="eyebrow">YOUR MOMENTS</span><h2>Active stories</h2></div></div>
              {recentStories.length ? <div className="social-profile-story-list">{recentStories.map((story) => <Link href={`/home/stories#story-${story.id}`} className="social-profile-story" key={story.id}>{story.photo_path && profileImageUrlByPath.get(story.photo_path) ? <img src={profileImageUrlByPath.get(story.photo_path)!} alt="" loading="lazy" /> : <span>✦</span>}<strong>{story.caption || "Your story"}</strong></Link>)}</div> : <p className="reference-rail-empty">Your active stories will appear here.</p>}
            </section>
            <details className="social-profile-edit-details social-profile-settings">
              <summary>Edit profile details and discovery preferences</summary>
              <form action={updateProfile} className="profile-form">
              <div className="field"><label htmlFor="display_name">Display name</label><input id="display_name" name="display_name" defaultValue={profile?.display_name || String(user.user_metadata?.display_name || "")} maxLength={80} required /></div>
              <div className="field"><label htmlFor="bio">About you</label><textarea id="bio" name="bio" defaultValue={profile?.bio || ""} maxLength={240} rows={4} placeholder="A few words about you..." /></div>
              <fieldset className={discoveryStyles.section}>
                <legend className={discoveryStyles.legend}>YOUR INTERESTS</legend>
                <p className={discoveryStyles.hint}>Choose up to 12 topics. These stay private unless you explicitly enable discoverability below.</p>
                <div className={discoveryStyles.grid}>
                  {INTEREST_OPTIONS.map((interest) => (
                    <label className={discoveryStyles.option} key={interest}>
                      <input type="checkbox" name="interests" value={interest} defaultChecked={selectedInterests.has(interest)} />
                      <span>{interest}</span>
                    </label>
                  ))}
                </div>
                <label className={discoveryStyles.option}>
                  <input type="checkbox" name="interests_discoverable" value="true" defaultChecked={discoveryPreferences?.interests_discoverable === true} />
                  <span>Allow my selected interests to help other members discover relevant connections</span>
                </label>
                <p className={discoveryStyles.hint}>Off by default. When enabled, only the topics you selected above can be used for matching. Your country and other private preferences stay private.</p>
              </fieldset>
              <fieldset className={discoveryStyles.section}>
                <legend className={discoveryStyles.legend}>LOCATION</legend>
                <div className="field"><label htmlFor="location">City or region (optional)</label><input id="location" name="location" defaultValue={profile?.location || ""} maxLength={120} placeholder="e.g. Chipata, Eastern Province" /></div>
                <p className={discoveryStyles.hint}>Your existing profile visibility setting controls who can see your location. It also helps prioritise nearby community content.</p>
              </fieldset>
              <fieldset className={discoveryStyles.section}>
                <legend className={discoveryStyles.legend}>COUNTRY</legend>
                <div className="field"><label htmlFor="country">Your country (optional)</label><input id="country" name="country" defaultValue={String(discoveryPreferences?.country ?? "")} maxLength={80} autoComplete="country-name" placeholder="e.g. Zambia" /></div>
                <p className={discoveryStyles.hint}>Your country is kept private and used to make country-relevant recommendations.</p>
              </fieldset>
              <div className="field"><label htmlFor="visibility">Who can discover your profile?</label><select id="visibility" name="visibility" defaultValue={profile?.visibility || "public"}><option value="public">Public to signed-in members</option><option value="members">All registered members</option><option value="friends">Accepted friends</option><option value="private">Only me</option></select></div>
              <p className="field-help">Your single profile photo is shared across your profile and Home Feed hero. Photos are optimized toward 1 MB, with a 2 MB maximum.</p>
              <div className="profile-form-actions"><PendingIconButton className="btn btn-primary" label="Save profile" pendingLabel="Saving…">Save profile</PendingIconButton></div>
            </form>
            </details>
          </section>
        <RoyaltyCopyright /></div>
      </section>
    </main>
  );
}
