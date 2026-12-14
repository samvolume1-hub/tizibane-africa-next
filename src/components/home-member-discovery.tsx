import { MemberDiscoveryRail } from "@/components/member-discovery-rail";
import { createClient } from "@/lib/supabase/server";
import { filterDiscoveryPeople, rankDiscoveryPeople } from "@/lib/member-discovery";

type DiscoverySignal = {
  member_id: string;
  mutual_connections: number;
  discoverable_interests: string[];
};
type DiscoveryProfile = {
  id: string;
  display_name: string | null;
  handle: string | null;
  bio: string | null;
  location: string | null;
  avatar_path: string | null;
  initials: string | null;
  avatar_color: string | null;
};
type NewMember = {
  id: string;
  display_name: string | null;
  avatar_path: string | null;
  initials: string | null;
  avatar_color: string | null;
  created_at: string;
};
const PROFILE_FIELDS = "id,display_name,handle,bio,location,avatar_path,initials,avatar_color";
const SHORTCUTS = [
  { href: "/home/connect", label: "SPOTLIGHT", symbol: "✦", detail: "Stories & topics" },
  { href: "/home/people", label: "EXPLORE", symbol: "⌕", detail: "People & ideas" },
  { href: "/home/premium", label: "BUSINESS", symbol: "◇", detail: "Business hub" },
  { href: "/home/groups", label: "GROUPS", symbol: "◎", detail: "Find your people" },
  { href: "/home/events", label: "FUNZONE", symbol: "✧", detail: "Things to do" },
];

export async function HomeMemberDiscovery({
  userId,
  mutedMemberIds,
  interests,
  location,
  bio,
}: {
  userId: string;
  mutedMemberIds: string[];
  interests: string[];
  location: string;
  bio: string;
}) {
  const supabase = await createClient();
  const [
    newMembersResult,
    discoveryPreferencesResult,
    discoverySignalsResult,
    friendshipResult,
    followResult,
    blockedPeopleResult,
  ] = await Promise.all([
    supabase.from("profiles").select("id,display_name,avatar_path,initials,avatar_color,created_at")
      .neq("id", userId)
      .gte("created_at", new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString())
      .order("created_at", { ascending: false }).limit(60),
    supabase.from("member_discovery_preferences").select("interests").eq("user_id", userId).maybeSingle(),
    supabase.rpc("get_member_discovery_candidates"),
    supabase.from("friendships").select("requester_id,recipient_id,status")
      .or("requester_id.eq." + userId + ",recipient_id.eq." + userId),
    supabase.from("follows").select("followed_id").eq("follower_id", userId),
    supabase.from("blocked_users").select("blocked_id").eq("blocker_id", userId),
  ]);

  const mutedIds = new Set(mutedMemberIds);
  const blockedIds = new Set((blockedPeopleResult.data ?? []).map((row) => row.blocked_id as string));
  // Profile RLS remains authoritative; also honour the same mute/block exclusions as before.
  const newMembers = ((newMembersResult.data ?? []) as NewMember[])
    .filter((member) => !mutedIds.has(member.id) && !blockedIds.has(member.id)).slice(0, 12);

  const signals = (discoverySignalsResult.data ?? []) as DiscoverySignal[];
  const mutualConnections = new Map(signals.map((row) => [row.member_id, row.mutual_connections]));
  const interestsByMember = new Map(signals.map((row) => [row.member_id, row.discoverable_interests ?? []]));
  const candidateIds = signals.map((row) => row.member_id);
  const profileBatches: { data: DiscoveryProfile[] | null; error: unknown }[] = [];

  if (!discoverySignalsResult.error && candidateIds.length) {
    // Preserve the established bounded hydration policy: no more than four 200-ID reads at once.
    for (let batchStart = 0; batchStart < candidateIds.length; batchStart += 800) {
      const batchCount = Math.min(4, Math.ceil((candidateIds.length - batchStart) / 200));
      const results = await Promise.all(Array.from({ length: batchCount }, (_, batch) => {
        const start = batchStart + batch * 200;
        return supabase.from("profiles").select(PROFILE_FIELDS)
          .in("id", candidateIds.slice(start, start + 200));
      }));
      profileBatches.push(...results as typeof profileBatches);
    }
  }

  const friendshipRows = (friendshipResult.data ?? []) as { requester_id: string; recipient_id: string; status: string }[];
  const acceptedIds = friendshipRows.filter((row) => row.status === "accepted")
    .map((row) => row.requester_id === userId ? row.recipient_id : row.requester_id);
  const pendingIds = friendshipRows.filter((row) => row.status === "pending")
    .map((row) => row.requester_id === userId ? row.recipient_id : row.requester_id);
  const followedIds = (followResult.data ?? []).map((row) => row.followed_id as string);
  const excludedIds = new Set([...acceptedIds, ...pendingIds, ...followedIds, ...mutedIds, ...blockedIds]);
  const profiles = profileBatches.flatMap((batch) => batch.data ?? []);
  const recommendationsAvailable = !discoverySignalsResult.error && !profileBatches.some((batch) => batch.error)
    && !friendshipResult.error && !followResult.error && !blockedPeopleResult.error;
  const recommendations = recommendationsAvailable
    ? rankDiscoveryPeople(
        filterDiscoveryPeople(profiles.map((profile) => ({
          ...profile,
          discoverable_interests: interestsByMember.get(profile.id) ?? [],
        })), excludedIds),
        {
          interests: discoveryPreferencesResult.data?.interests ?? interests,
          location,
          bio,
          mutualConnections,
        },
      ).slice(0, 12)
    : [];

  const members = [
    ...newMembers.map((member) => ({
      id: member.id,
      name: member.display_name?.trim() || "TIZIBANE member",
      avatarUrl: null as string | null,
      avatarColor: member.avatar_color || "#8064a2",
      initials: member.initials || "M",
      kind: "new" as const,
    })),
    ...recommendations.filter((person) => !newMembers.some((member) => member.id === person.id)).map((person) => ({
      id: person.id,
      name: person.display_name?.trim() || "TIZIBANE member",
      avatarUrl: null as string | null,
      avatarColor: person.avatar_color || "#8064a2",
      initials: person.initials || "M",
      kind: "suggested" as const,
    })),
  ];
  const imagePaths = [...new Set([
    ...newMembers.map((person) => person.avatar_path),
    ...recommendations.map((person) => person.avatar_path),
  ].filter((path): path is string => Boolean(path)))];
  const { data: signedImages } = imagePaths.length
    ? await supabase.storage.from("community-photos").createSignedUrls(imagePaths, 60 * 60)
    : { data: [] };
  const signedUrlByPath = new Map((signedImages ?? []).map((item) => [item.path, item.signedUrl]));
  const newMemberById = new Map(newMembers.map((member) => [member.id, member]));
  const recommendationById = new Map(recommendations.map((person) => [person.id, person]));
  const railMembers = members.map((member) => {
    const profile = newMemberById.get(member.id) ?? recommendationById.get(member.id);
    return {
      ...member,
      avatarUrl: profile?.avatar_path ? signedUrlByPath.get(profile.avatar_path) ?? null : null,
    };
  });

  return <MemberDiscoveryRail members={railMembers} shortcuts={SHORTCUTS} />;
}
