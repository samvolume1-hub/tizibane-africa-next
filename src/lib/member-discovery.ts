export const INTEREST_KEYWORDS: Record<string, string[]> = {
  "Music": ["music","song","songs","artist","album","concert","musician","singing","singer"],
  "Sports": ["sport","sports","football","soccer","basketball","athletics","match","team","player","cricket","tennis"],
  "Business & Entrepreneurship": ["business","entrepreneur","startup","company","market","trade","trading","investment","investing","sales","finance"],
  "Politics & Current Affairs": ["politics","political","government","election","president","policy","parliament","minister","governance"],
  "Technology": ["technology","tech","software","coding","programming","computer","developer","app","digital"],
  "Education & Learning": ["education","learning","school","university","course","study","student","teaching","training"],
  "Arts & Culture": ["art","culture","dance","film","movie","theatre","fashion","design","heritage"],
  "Community & Local Events": ["community","event","festival","volunteer","charity","local","gathering"],
  "Health & Wellness": ["health","wellness","fitness","nutrition","mental","exercise","medical"],
  "Travel & Tourism": ["travel","tourism","tourist","hotel","destination","trip","tour"],
  "Agriculture": ["agriculture","farming","farmer","crops","livestock","agro","harvest"],
  "Gaming": ["gaming","game","games","esports","console","gamer"],
  "Food & Cooking": ["food","cooking","recipe","restaurant","cuisine","chef"],
  "Fashion & Beauty": ["fashion","beauty","clothing","style","makeup"],
  "Relationships & Family": ["family","parenting","relationship","marriage","children"],
};

const IGNORED_WORDS = new Set(["about","after","again","also","and","are","because","been","being","but","can","could","did","does","for","from","have","here","how","into","its","just","like","more","most","not","our","out","over","same","some","than","that","the","their","them","then","there","these","they","this","those","through","too","very","was","were","what","when","where","which","who","will","with","would","you","your"]);
export const wordsIn = (value: string) => (value.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).filter((word) => !IGNORED_WORDS.has(word));

export type DiscoveryPerson = { id: string; display_name: string; bio?: string | null; location?: string | null; discoverable_interests?: string[] | null };
export type DiscoveryPersonContext = {
  interests?: string[] | null;
  bio?: string | null;
  location?: string | null;
  mutualConnections?: ReadonlyMap<string, number>;
};

export function scoreDiscoveryPerson(person: DiscoveryPerson, context: DiscoveryPersonContext = {}): number {
  const mutualConnections = context.mutualConnections?.get(person.id) ?? 0;
  const candidateWords = new Set(wordsIn(person.bio ?? ""));
  const ownBioWords = new Set(wordsIn(context.bio ?? ""));
  const sharedBioWords = [...candidateWords].filter((word) => ownBioWords.has(word)).length;
  const selectedInterests = (context.interests ?? []).filter((interest) => interest in INTEREST_KEYWORDS);
  const discoverableInterests = new Set(person.discoverable_interests ?? []);
  const explicitInterestMatches = selectedInterests.filter((interest) => discoverableInterests.has(interest)).length;
  const bioInterestMatches = selectedInterests.filter((interest) =>
    INTEREST_KEYWORDS[interest].some((keyword) => candidateWords.has(keyword)),
  ).length;
  const ownLocation = String(context.location ?? "").trim().toLocaleLowerCase();
  const candidateLocation = String(person.location ?? "").trim().toLocaleLowerCase();
  const sharedLocation = ownLocation.length >= 2 && ownLocation === candidateLocation ? 1 : 0;
  return mutualConnections * 8 + explicitInterestMatches * 5 + bioInterestMatches * 2 + sharedLocation * 3 + Math.min(sharedBioWords, 6) * 0.5;
}

export function rankDiscoveryPeople<T extends DiscoveryPerson>(
  people: T[],
  context: DiscoveryPersonContext = {},
): T[] {
  return [...people].sort((a, b) =>
    scoreDiscoveryPerson(b, context) - scoreDiscoveryPerson(a, context)
    || a.display_name.localeCompare(b.display_name),
  );
}

export function filterDiscoveryPeople<T extends DiscoveryPerson>(
  people: T[],
  excludedMemberIds: Iterable<string>,
): T[] {
  const excluded = new Set(excludedMemberIds);
  return people.filter((person) => !excluded.has(person.id));
}

export type DiscoveryPost = { id: string; body: string; created_at: string };
export type DiscoveryReaction = { post_id: string; user_id: string };
export type DiscoveryComment = { post_id: string; author_id: string };

export type DiscoveryEngagement = {
  reactionCount: number;
  commentCount: number;
  memberReacted: boolean;
  memberCommented: boolean;
};

export type DiscoveryContext = {
  interests?: string[] | null;
  country?: string | null;
  location?: string | null;
  reactions?: DiscoveryReaction[];
  comments?: DiscoveryComment[];
  engagement?: ReadonlyMap<string, DiscoveryEngagement>;
  memberId?: string;
  posts?: DiscoveryPost[];
  now?: number;
  learnedWords?: ReadonlySet<string>;
};

function collectLearnedInterestWords(context: DiscoveryContext): Set<string> {
  const memberId = context.memberId ?? "";
  const engagedPostIds = new Set([
    ...(context.reactions ?? []).filter((reaction) => reaction.user_id === memberId).map((reaction) => reaction.post_id),
    ...(context.comments ?? []).filter((comment) => comment.author_id === memberId).map((comment) => comment.post_id),
    ...[...(context.engagement ?? new Map())]
      .filter(([, signal]) => signal.memberReacted || signal.memberCommented)
      .map(([postId]) => postId),
  ]);
  const postsById = new Map((context.posts ?? []).map((candidate) => [candidate.id, candidate]));
  return new Set([...engagedPostIds].flatMap((postId) => {
    const engaged = postsById.get(postId);
    return engaged ? wordsIn(engaged.body) : [];
  }));
}

export function scoreDiscoveryPost(post: DiscoveryPost, context: DiscoveryContext = {}): number {
  const interestWords = context.learnedWords ?? collectLearnedInterestWords(context);
  const selectedInterests = (context.interests ?? []).filter((interest) => interest in INTEREST_KEYWORDS);
  const countryNeedle = String(context.country ?? "").trim().toLocaleLowerCase();
  const locationNeedles = String(context.location ?? "").split(/[,;]/).map((part) => part.trim().toLocaleLowerCase()).filter((part) => part.length >= 3);
  const body = post.body.toLocaleLowerCase();
  const postWords = new Set(wordsIn(post.body));
  const learnedWordMatches = new Set([...postWords].filter((word) => interestWords.has(word))).size;
  const profileInterestMatches = selectedInterests.filter((interest) => INTEREST_KEYWORDS[interest].some((keyword) => postWords.has(keyword))).length;
  const countryMatch = countryNeedle.length >= 3 && body.includes(countryNeedle) ? 1 : 0;
  const locationMatch = locationNeedles.some((location) => body.includes(location)) ? 1 : 0;
  const postSignals = context.engagement?.get(post.id);
  const reactionCount = postSignals?.reactionCount ?? (context.reactions ?? []).filter((reaction) => reaction.post_id === post.id).length;
  const commentCount = postSignals?.commentCount ?? (context.comments ?? []).filter((comment) => comment.post_id === post.id).length;
  const engagement = reactionCount + commentCount * 1.5;
  const ageDays = Math.max(0, ((context.now ?? Date.now()) - new Date(post.created_at).getTime()) / 86400000);
  const freshness = Math.max(0, 2 - ageDays * 0.2);
  return learnedWordMatches * 3 + profileInterestMatches * 4 + countryMatch * 2.5 + locationMatch * 3 + engagement * 0.35 + freshness;
}

export function rankDiscoveryPosts<T extends DiscoveryPost>(posts: T[], context: DiscoveryContext = {}): T[] {
  const sourcePosts = context.posts ?? posts;
  const completeContext = {
    ...context,
    posts: sourcePosts,
    learnedWords: collectLearnedInterestWords({ ...context, posts: sourcePosts }),
  };
  return [...posts].sort((a, b) => scoreDiscoveryPost(b, completeContext) - scoreDiscoveryPost(a, completeContext)
    || new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}


export function getOtherProfiles<T extends { id: string }>(
  directoryProfiles: T[],
  newUserIds: ReadonlySet<string>,
  recommendationIds: ReadonlySet<string>,
): T[] {
  return directoryProfiles
    .filter((profile) => !newUserIds.has(profile.id) && !recommendationIds.has(profile.id))
    .slice(0, 40);
}
