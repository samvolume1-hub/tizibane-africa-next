import { CommunityNavigation } from "@/components/community-navigation";
import { GuestDestinationView } from "@/components/guest-destination";
import styles from "./people.module.css";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  sendFriendRequest, respondFriendRequest, cancelFriendRequest,
  endFriendship, toggleFollow,
} from "../people-actions";
import { startDirectMessage } from "../message-actions";
import { blockMember } from "../safety-actions";
import { toggleMemberPreference } from "../member-preference-actions";
import { ReportControl } from "../report-control";
import { PendingIconButton } from "@/components/pending-icon-button";
import { PortalDisclosureMenu } from "@/components/portal-disclosure-menu";
import { filterDiscoveryPeople, getOtherProfiles, rankDiscoveryPeople } from "@/lib/member-discovery";

type Profile = {
  id: string;
  handle: string | null;
  display_name: string;
  bio: string;
  location: string;
  avatar_path: string | null;
  cover_path: string | null;
  avatar_color: string;
  initials: string;
  created_at?: string;
  discoverable_interests?: string[];
};
type Friendship = { id: string; requester_id: string; recipient_id: string; status: string };
type Follow = { followed_id: string };
const PROFILE_FIELDS = "id,handle,display_name,bio,location,avatar_path,cover_path,avatar_color,initials,created_at";

function safeSearch(value: string) {
  return value.slice(0, 50).replace(/[^a-zA-Z0-9_ -]/g, "").trim();
}

export const dynamic = "force-dynamic";

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; error?: string }>;
}) {
  const params = await searchParams;
  const q = safeSearch(params.q ?? "");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/guest/start?destination=community");
  if (user.is_anonymous) return <GuestDestinationView destination="explore" />;

  const [
    discoverySignalsResult, friendResult, followResult, blockedResult,
    preferenceResult, ownProfileResult, discoveryPreferencesResult, directoryResult,
  ] = await Promise.all([
    supabase.rpc("get_member_discovery_candidates"),
    supabase.from("friendships").select("id,requester_id,recipient_id,status")
      .or("requester_id.eq." + user.id + ",recipient_id.eq." + user.id),
    supabase.from("follows").select("followed_id").eq("follower_id", user.id),
    supabase.from("blocked_users").select("blocked_id").eq("blocker_id", user.id),
    supabase.from("member_preferences").select("member_id,muted,best_friend").eq("owner_id", user.id),
    supabase.from("profiles").select("location,bio").eq("id", user.id).maybeSingle(),
    supabase.from("member_discovery_preferences").select("interests").eq("user_id", user.id).maybeSingle(),
    q
      ? Promise.resolve({ data: [] as Profile[], error: null })
      : supabase.from("profiles").select(PROFILE_FIELDS).neq("id", user.id)
          .order("created_at", { ascending: false }).limit(160),
  ]);

  const discoverySignals = (discoverySignalsResult.data ?? []) as {
    member_id: string; mutual_connections: number; discoverable_interests: string[];
  }[];
  const mutualConnectionCounts = new Map(discoverySignals.map((row) => [row.member_id, row.mutual_connections]));
  const discoverableInterestByMember = new Map(discoverySignals.map((row) => [row.member_id, row.discoverable_interests ?? []]));
  const candidateIds = discoverySignals.map((row) => row.member_id);

  const candidateProfileBatches: { data: Profile[] | null; error: unknown }[] = [];
  if (!q && !discoverySignalsResult.error && candidateIds.length) {
    // Keep profile hydration bounded: at most four concurrent 200-member reads.
    for (let batchStart = 0; batchStart < candidateIds.length; batchStart += 800) {
      const batchCount = Math.min(4, Math.ceil((candidateIds.length - batchStart) / 200));
      const batchResults = await Promise.all(Array.from({ length: batchCount }, (_, batch) => {
        const start = batchStart + batch * 200;
        return supabase.from("profiles").select(PROFILE_FIELDS).neq("id", user.id)
          .in("id", candidateIds.slice(start, start + 200));
      }));
      candidateProfileBatches.push(...batchResults as typeof candidateProfileBatches);
    }
  }

  const searchResult = q
    ? await supabase.from("profiles").select(PROFILE_FIELDS).neq("id", user.id)
        .or("display_name.ilike.%" + q + "%,handle.ilike.%" + q + "%")
        .order("display_name", { ascending: true }).limit(80)
    : null;

  const blockedIds = new Set((blockedResult.data ?? []).map((row) => row.blocked_id));
  const preferences = new Map((preferenceResult.data ?? []).map((row) => [row.member_id, row]));
  const friendships = (friendResult.data ?? []) as Friendship[];
  const follows = (followResult.data ?? []) as Follow[];
  const acceptedIds = friendships.filter((row) => row.status === "accepted")
    .map((row) => row.requester_id === user.id ? row.recipient_id : row.requester_id);
  const pendingIds = friendships.filter((row) => row.status === "pending")
    .map((row) => row.requester_id === user.id ? row.recipient_id : row.requester_id);
  const followedIds = follows.map((row) => row.followed_id);
  const mutedIds = [...preferences.values()].filter((row) => row.muted).map((row) => row.member_id);
  const excludedIds = new Set([...acceptedIds, ...pendingIds, ...followedIds, ...mutedIds, ...blockedIds]);

  const directoryProfiles = ((directoryResult.data ?? []) as Profile[]).filter((profile) => !blockedIds.has(profile.id));
  const candidateProfiles = candidateProfileBatches.flatMap((batch) => batch.data ?? [])
    .filter((profile) => !blockedIds.has(profile.id));
  const withDiscoverySignals = (profile: Profile) => ({
    ...profile,
    discoverable_interests: discoverableInterestByMember.get(profile.id) ?? [],
  });
  const eligibleCandidates = filterDiscoveryPeople(candidateProfiles.map(withDiscoverySignals), excludedIds);
  const eligibleDirectory = filterDiscoveryPeople(directoryProfiles.map(withDiscoverySignals), excludedIds);
  // Fall back after privacy, block, mute and existing-connection exclusions too.
  const recommendationSource = eligibleCandidates.length ? eligibleCandidates : eligibleDirectory;
  const rankedRecommendations = rankDiscoveryPeople(recommendationSource, {
    interests: discoveryPreferencesResult.data?.interests,
    location: ownProfileResult.data?.location,
    bio: ownProfileResult.data?.bio,
    mutualConnections: mutualConnectionCounts,
  });
  const newUsers = q ? [] : directoryProfiles
    .filter((profile) => !excludedIds.has(profile.id))
    .sort((a, b) => (Date.parse(b.created_at ?? "") || 0) - (Date.parse(a.created_at ?? "") || 0))
    .slice(0, 8);
  const newUserIds = new Set(newUsers.map((profile) => profile.id));
  const recommendations = q ? [] : rankedRecommendations
    .filter((profile) => !newUserIds.has(profile.id))
    .slice(0, 12);
  const recommendationIds = new Set(recommendations.map((profile) => profile.id));
  // Other Profiles is the full visible directory remainder, not another
  // recommendations list. Keep existing friends, pending requests, followed
  // and muted members visible here; their cards show the correct relationship
  // state and actions. Blocked / non-visible profiles are already removed by
  // the directory query and directoryProfiles filter.
  const otherProfiles = q ? [] : getOtherProfiles(directoryProfiles, newUserIds, recommendationIds);
  const profiles = q
    ? ((searchResult?.data ?? []) as Profile[]).filter((profile) => !blockedIds.has(profile.id))
    : [...newUsers, ...recommendations, ...otherProfiles];

  const incoming = friendships.filter((row) => row.recipient_id === user.id && row.status === "pending");
  const allProfiles = [...new Map([...profiles, ...directoryProfiles].map((profile) => [profile.id, profile])).values()];
  const missingIncomingIds = incoming.map((row) => row.requester_id)
    .filter((id) => !allProfiles.some((profile) => profile.id === id));
  let incomingProfiles: Profile[] = [];
  if (missingIncomingIds.length) {
    const { data } = await supabase.from("profiles").select(PROFILE_FIELDS).in("id", missingIncomingIds);
    incomingProfiles = (data ?? []) as Profile[];
  }
  const profileById = new Map([...allProfiles, ...incomingProfiles].map((profile) => [profile.id, profile]));
  const followSet = new Set(follows.map((row) => row.followed_id));
  const friendByMember = new Map<string, Friendship>();
  for (const friendship of friendships) {
    const otherId = friendship.requester_id === user.id ? friendship.recipient_id : friendship.requester_id;
    friendByMember.set(otherId, friendship);
  }

  const avatarProfiles = [...new Map([...allProfiles, ...incomingProfiles]
    .filter((profile) => profile.avatar_path).map((profile) => [profile.avatar_path, profile])).values()];
  const coverProfiles = [...new Map(allProfiles.filter((profile) => profile.cover_path)
    .map((profile) => [profile.cover_path, profile])).values()];
  const [avatarResult, coverResult] = await Promise.all([
    avatarProfiles.length
      ? supabase.storage.from("community-photos").createSignedUrls(avatarProfiles.map((profile) => profile.avatar_path!), 3600)
      : Promise.resolve({ data: [] }),
    coverProfiles.length
      ? supabase.storage.from("community-photos").createSignedUrls(coverProfiles.map((profile) => profile.cover_path!), 3600)
      : Promise.resolve({ data: [] }),
  ]);
  const avatarUrlByPath = new Map((avatarResult.data ?? []).map((item) => [item.path, item.signedUrl]));
  const coverUrlByPath = new Map((coverResult.data ?? []).map((item) => [item.path, item.signedUrl]));
  const avatarUrls: Record<string, string> = {};
  const coverUrls: Record<string, string> = {};
  for (const profile of [...allProfiles, ...incomingProfiles]) {
    const avatarUrl = profile.avatar_path ? avatarUrlByPath.get(profile.avatar_path) : null;
    const coverUrl = profile.cover_path ? coverUrlByPath.get(profile.cover_path) : null;
    if (avatarUrl) avatarUrls[profile.id] = avatarUrl;
    if (coverUrl) coverUrls[profile.id] = coverUrl;
  }

  const renderPersonCard = (profile: Profile, tag?: string) => {
    const friendship = friendByMember.get(profile.id);
    const incomingRequest = friendship?.status === "pending" && friendship.recipient_id === user.id;
    const outgoingRequest = friendship?.status === "pending" && friendship.requester_id === user.id;
    const areFriends = friendship?.status === "accepted";
    return (
      <article className="person-card person-card-with-cover" key={profile.id}>
        {coverUrls[profile.id]
          ? <img className="person-cover-image" src={coverUrls[profile.id]} alt="" loading="lazy" decoding="async" />
          : <div className="person-cover-placeholder" aria-hidden="true" />}
        {tag && <span className="person-card-tag">{tag}</span>}
        <div className="person-identity">
          <Link href={`/home/member/${profile.id}`} className="person-avatar-link" aria-label={`View ${profile.display_name} profile`}>
            {avatarUrls[profile.id]
              ? <img src={avatarUrls[profile.id]} alt="" loading="lazy" decoding="async" className="person-avatar" />
              : <div className="person-avatar person-avatar-fallback" style={{ background: profile.avatar_color || undefined }}>{profile.initials || "TZ"}</div>}
          </Link>
          <div className="person-copy">
            <strong><Link href={`/home/member/${profile.id}`} className="person-name-link">{profile.display_name}</Link></strong>
            <span>{profile.handle ? "@" + profile.handle : "TIZIBANE member"}{profile.location ? " · " + profile.location : ""}</span>
            {profile.bio && <p>{profile.bio}</p>}
          </div>
        </div>
        <div className="person-actions">
          {areFriends
            ? <form action={startDirectMessage}><input type="hidden" name="recipient_id" value={profile.id} /><PendingIconButton className="text-action" label="Message member" pendingLabel="Opening…">Message</PendingIconButton></form>
            : incomingRequest
              ? <span className="member-state pending-state">Request received above</span>
              : outgoingRequest
                ? <span className="member-state pending-state">Request sent</span>
                : !friendship
                  ? <form action={sendFriendRequest}><input type="hidden" name="member_id" value={profile.id} /><input type="hidden" name="query" value={q} /><PendingIconButton className="btn btn-primary" label="Add friend" pendingLabel="Sending…">Add friend</PendingIconButton></form>
                  : <span className="member-state">Not connected</span>}
          <form action={toggleFollow}>
            <input type="hidden" name="member_id" value={profile.id} /><input type="hidden" name="query" value={q} />
            <PendingIconButton className="text-action" label={followSet.has(profile.id) ? "Unfollow member" : "Follow member"} pendingLabel="Updating…" pressed={followSet.has(profile.id)}>
              {followSet.has(profile.id) ? "Following · Unfollow" : "＋ Follow"}
            </PendingIconButton>
          </form>
          <form action={toggleMemberPreference}>
            <input type="hidden" name="member_id" value={profile.id} /><input type="hidden" name="preference" value="best_friend" />
            <input type="hidden" name="enabled" value={String(!preferences.get(profile.id)?.best_friend)} />
            <PendingIconButton className="text-action" label="Toggle best friend" pendingLabel="Updating…" pressed={Boolean(preferences.get(profile.id)?.best_friend)}>
              {preferences.get(profile.id)?.best_friend ? "★ Best friend" : "☆ Best friend"}
            </PendingIconButton>
          </form>
          <PortalDisclosureMenu
            className="person-more-actions"
            triggerClassName="person-more-trigger"
            triggerLabel="More member actions"
            trigger="More"
            panelClassName="person-more-menu"
          >
            {areFriends && <form action={endFriendship}><input type="hidden" name="friendship_id" value={friendship!.id} /><input type="hidden" name="query" value={q} /><PendingIconButton className="text-action muted-action" label="Remove friend" pendingLabel="Updating…">Remove friend</PendingIconButton></form>}
            {outgoingRequest && <form action={cancelFriendRequest}><input type="hidden" name="friendship_id" value={friendship!.id} /><input type="hidden" name="query" value={q} /><PendingIconButton className="text-action muted-action" label="Cancel friend request" pendingLabel="Cancelling…">Cancel request</PendingIconButton></form>}
            <form action={toggleMemberPreference}>
              <input type="hidden" name="member_id" value={profile.id} /><input type="hidden" name="preference" value="muted" />
              <input type="hidden" name="enabled" value={String(!preferences.get(profile.id)?.muted)} />
              <PendingIconButton className="text-action muted-action" label={preferences.get(profile.id)?.muted ? "Unmute member" : "Mute member"} pendingLabel="Updating…" pressed={Boolean(preferences.get(profile.id)?.muted)}>
                {preferences.get(profile.id)?.muted ? "Unmute" : "Mute"}
              </PendingIconButton>
            </form>
            <form action={blockMember}><input type="hidden" name="member_id" value={profile.id} /><PendingIconButton className="text-action muted-action" label="Block member" pendingLabel="Blocking…">Block</PendingIconButton></form>
            <ReportControl kind="member" targetId={profile.id} displayName={profile.display_name} />
          </PortalDisclosureMenu>
        </div>
      </article>
    );
  };

  const coreError = friendResult.error || followResult.error || blockedResult.error || preferenceResult.error
    || (q ? searchResult?.error : directoryResult.error);
  const section = (title: string, kicker: string, people: Profile[], empty: string, tag?: string) => (
    <section className="people-discovery-section" aria-label={title}>
      <div className="people-section-heading">
        <div><span className="eyebrow">{kicker}</span><h2>{title}</h2></div>
        <span className="people-count">{people.length} {people.length === 1 ? "member" : "members"}</span>
      </div>
      {people.length
        ? <div className="people-list">{people.map((profile) => renderPersonCard(profile, tag))}</div>
        : <div className="people-empty"><p>{empty}</p></div>}
    </section>
  );

  return (
    <main className="app-layout">
      <CommunityNavigation active="people" />
      <section className="app-main">
        <header className="topbar">
          <Link href="/home" className="back-link">← Community home</Link>
        </header>
        <div className={`app-content people-directory people-discovery-page ${styles.peopleDiscoveryPage}`}>
          {params.error && <div className="notice" role="alert">{params.error}</div>}
          {params.status && <div className="notice" role="status">{params.status}</div>}
          <section className="people-search-panel people-title-panel" aria-labelledby="find-people-title">
            <div className="people-hero-copy">
              <h1 id="find-people-title">Find people</h1>
            </div>
            <form method="get" className="people-search" role="search">
              <label className="people-search-label" htmlFor="people-query">Search people</label>
              <input id="people-query" name="q" defaultValue={q} maxLength={50} placeholder="Search by name or username…" />
              <button className="btn btn-primary" type="submit">Search people</button>
              {q && <Link className="btn people-clear-search" href="/home/people">Clear search</Link>}
            </form>
          </section>

          {incoming.length > 0 && (
            <section className="module-section people-requests-section">
              <div className="people-section-heading">
                <div><span className="eyebrow">Your inbox</span><h2>Friend requests</h2></div>
                <span className="people-count">{incoming.length} waiting</span>
              </div>
              <div className="people-list">
                {incoming.map((request) => {
                  const profile = profileById.get(request.requester_id);
                  return (
                    <article className="person-card" key={request.id}>
                      <div className="person-identity">
                        {avatarUrls[request.requester_id]
                          ? <img src={avatarUrls[request.requester_id]} alt="" loading="lazy" decoding="async" className="person-avatar" />
                          : <div className="person-avatar person-avatar-fallback">{profile?.initials || "TZ"}</div>}
                        <div><strong>{profile?.display_name || "TIZIBANE member"}</strong><span>{profile?.handle ? "@" + profile.handle : "Member"}</span></div>
                      </div>
                      <div className="person-actions">
                        <form action={respondFriendRequest}><input type="hidden" name="friendship_id" value={request.id} /><input type="hidden" name="response" value="accepted" /><input type="hidden" name="query" value={q} /><PendingIconButton className="btn btn-primary" label="Accept friend request" pendingLabel="Accepting…">Accept</PendingIconButton></form>
                        <form action={respondFriendRequest}><input type="hidden" name="friendship_id" value={request.id} /><input type="hidden" name="response" value="declined" /><input type="hidden" name="query" value={q} /><PendingIconButton className="text-action muted-action" label="Decline friend request" pendingLabel="Declining…">Decline</PendingIconButton></form>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {coreError
            ? <div className="module"><h3>Member directory is temporarily unavailable</h3><p>Please refresh in a moment. Your account and existing connections have not been changed.</p></div>
            : q
              ? section("Search results", "Member search", profiles, "No matching profiles found. Try another name or username.")
              : <>
                  {section("New Users", "Recently joined", newUsers, "New members will appear here as people join TIZIBANE.", "New member")}
                  {section("People You May Know", "Suggested connections", recommendations, "We’ll suggest members as more people join and complete their profiles.", "Suggested")}
                  {section("Other Profiles", "Explore the community", otherProfiles, "There are no additional profiles to show right now.")}
                </>}

          <p className="people-directory-note">Only profiles you can view appear. Blocked and muted members are hidden.</p>
        </div>
      </section>
    </main>
  );
}
