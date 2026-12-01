export const ALLOWED_INTERESTS = [
  "Music", "Sports", "Business & Entrepreneurship", "Politics & Current Affairs",
  "Technology", "Education & Learning", "Arts & Culture", "Community & Local Events",
  "Health & Wellness", "Travel & Tourism", "Agriculture", "Gaming", "Food & Cooking",
  "Fashion & Beauty", "Relationships & Family",
] as const;

export type ProfileDiscoveryInput = {
  displayName: string;
  bio: string;
  location: string;
  country: string;
  interests: string[];
  visibility: string;
};

export function validateProfileDiscoveryInput(input: ProfileDiscoveryInput): string | null {
  if (!input.displayName || input.displayName.length > 80) return "Your display name must be between 1 and 80 characters.";
  if (input.bio.length > 240) return "Your bio must be 240 characters or fewer.";
  if (input.location.length > 120) return "Your location must be 120 characters or fewer.";
  if (input.country.length > 80) return "Your country must be 80 characters or fewer.";
  if (input.interests.length > 12 || input.interests.some((interest) => !ALLOWED_INTERESTS.includes(interest as typeof ALLOWED_INTERESTS[number]))) return "Choose up to 12 valid interests.";
  if (!["public", "members", "friends", "private"].includes(input.visibility)) return "Choose a valid profile visibility setting.";
  return null;
}

export async function saveProfileAndPreferences<T extends { ok: boolean; code?: string }>(
  saveProfile: () => Promise<T>,
  savePreferences: () => Promise<{ ok: boolean }>,
): Promise<{ status: "profile_failed"; profile: T } | { status: "preferences_failed"; profile: T } | { status: "saved"; profile: T }> {
  const profile = await saveProfile();
  if (!profile.ok) return { status: "profile_failed", profile };
  const preferences = await savePreferences();
  if (!preferences.ok) return { status: "preferences_failed", profile };
  return { status: "saved", profile };
}

export async function saveDiscoveryPreferences(
  supabase: { from: (table: string) => any },
  userId: string,
  interests: string[],
  country: string,
  interestsDiscoverable = false,
): Promise<{ ok: boolean; error: unknown }> {
  const { data, error } = await supabase
    .from("member_discovery_preferences")
    .upsert({ user_id: userId, interests, country, interests_discoverable: interestsDiscoverable, updated_at: new Date().toISOString() }, { onConflict: "user_id" })
    .select("user_id")
    .maybeSingle();
  return { ok: Boolean(data?.user_id) && !error, error };
}
