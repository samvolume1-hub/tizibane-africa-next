# TIZIBANE — Completed Areas Lock Register

**Status:** Active project guardrail  
**Last reviewed:** 14 December 2026  
**Applies to:** `samvolume1-hub/tizibane-africa-next`  
**Source of truth:** The latest explicit user instruction and the merged state of `main`.

This register identifies completed, accepted areas that must not be changed casually. It is a change-control boundary, not a ban on all future development.

## 1. Non-negotiable rules

1. **Do not modify a locked area** — including its appearance, wording, layout, responsive behaviour, navigation, interaction, data contract, or implementation — unless the user explicitly authorizes work on that area.
2. Do not use a locked area as a convenient place for unrelated styling, cleanup, refactoring, dependency changes, or performance work.
3. Do not let a change to an unlocked feature cause regressions in a locked area. Keep changes narrowly scoped and add/retain regression tests for protected behaviour.
4. If a requested change appears to require touching a locked area, stop and explain the exact dependency and proposed minimal scope. Obtain explicit approval before proceeding.
5. Never interpret a green CI run, a merged PR, or a deployment as permission to redesign or alter other completed areas.
6. Preserve existing member accounts, content, relationships, messages, media, and other production data. No destructive data operation, schema change, migration, or Supabase configuration change without separate explicit approval.
7. A lock can be changed only by a later, explicit user instruction. Record the change here with its date and scope.

## 2. Locked pages and responsive baseline

### 2.1 Welcome page
- The approved Welcome page design, composition, copy, illustrations, and animations are locked.
- Do not redesign, restyle, rearrange, or replace its approved visual elements.

### 2.2 Login / sign-in page
- The approved Login/sign-in page design and established sign-in experience are locked.
- Do not redesign its layout, copy, styling, or established authentication flow.

### 2.3 Approved small-phone interface
- The current successful small-phone GUI is the visual baseline and is locked against unsolicited changes.
- Preserve its established spacing, sizing, navigation, card treatments, typography, controls, and Light/Dark Mode presentation.
- Do not introduce broad mobile CSS overrides or alter small-phone breakpoints as collateral work.
- When improving larger screens, use the accepted small-phone experience as a reference where appropriate; do not regress the small-phone layout.
- A specifically requested mobile feature change may touch only the named feature and must preserve the rest of the small-phone interface.

## 3. Completed feature areas protected from unsolicited changes

### 3.1 Home feed and post composer
- Preserve the established feed behaviour, ranking and filtering rules, privacy/block/mute boundaries, and 12-post viewport.
- Preserve post creation, editing, reactions, comments, media handling, and upload behaviour.
- The accepted composer cleanup is locked: remove idle helper paragraphs; keep native browser spellcheck; show the character counter only near the 4,000-character limit (starting at 3,500); retain the 4,000-character enforcement.
- Do not reintroduce the removed spelling explanation, idle safety/helper paragraphs, or permanently visible empty counter.
- Do not change accepted composer copy or controls as part of unrelated work.

### 3.2 Home opportunity panels
- Preserve the accepted Groups and upcoming Events preview content, filters, ordering, limits, destinations, empty states, visual class names, and community CTA.
- The progressive rendering implementation merged in PR #448 is part of the accepted baseline. Further performance work must preserve the visible content and behaviour.

### 3.3 Messages and private conversations
The following completed Messages work is locked:
- `/home/messages` opens the inbox/list when no conversation ID is supplied; a conversation opens only when its ID is explicitly supplied. Direct conversation links must continue to work.
- The Chats destination and back-navigation behaviour must continue to return to the inbox correctly.
- The private-conversation empty state remains a slim, single-line horizontal treatment: “Say hello.” and “Start chatting.”; do not restore the large envelope/vertical empty-state layout or the excessive vertical gap.
- The composer remains clean: no idle spelling/personal-safety paragraphs and no permanently visible `0/4000` counter. Reveal the counter only near the limit; preserve sending, editing, spellcheck, and the 4,000-character limit.
- The Choose a Friend action retains its accepted black text and plus glyph on the existing surface.
- Messages action-icon colour work is not yet included in the lock: corrective PR #445 is still open and requires its own checks and visual acceptance before it can be marked complete.
- The mobile inbox/list card uses the available viewport space, with the conversation list independently scrollable when needed (PR #449).
- Do not alter message delivery, editing, conversation data, privacy, calls, or Realtime behaviour during visual-only changes.

### 3.4 Spotlight
- The section remains named **SPOTLIGHT**. Do not rename it to Connections or another label.
- The six accepted topics remain exactly:
  1. Music Reviews
  2. Sports Feed
  3. Chipata Activities
  4. Zambian Politics
  5. ONLINE TRADING
  6. Business
- The existing Spotlight carousel/topic presentation is accepted and locked. Do not add, remove, reorder, or rename topics or redesign the carousel without explicit approval.
- Preserve its established feed relevance/freshness behaviour unless a specific fix is authorized.

### 3.5 Navigation and account/profile access
- Preserve established route destinations and working navigation behaviour. Do not remove, rename, or silently repurpose destinations.
- Keep the notification bell visible and working.
- Preserve the accepted mobile More panel and its secondary destinations, with Spotlight remaining a direct bottom-navigation destination.
- Preserve the accepted desktop navigation treatment, including the desktop More control removal and the small-phone More access.
- Preserve the completed profile/account navigation and account-management flows. Do not break profile access, account actions, or their route targets while changing adjacent layout.
- Do not reintroduce previously removed navigation controls or floating Help & Support UI without approval.

### 3.6 Themes, typography, and established component sizing
- Preserve the approved Light Mode and Dark Mode visual direction and the successful small-phone rendering.
- Keep the explicit **LIGHT MODE / DARK MODE** switch labels and established theme-switch behaviour.
- Preserve the accepted typography system and hierarchy; do not introduce arbitrary fonts or change font roles.
- Preserve the established compact/professional control sizing and the accepted Create a Post sizing reference. Do not enlarge middle-column buttons, dropdown tabs, or navigation controls as collateral changes.
- Do not add override layers that cause cross-theme or cross-breakpoint regressions.

## 4. Protected product and data contracts

Unless the user explicitly authorizes a dedicated change, preserve:
- Authentication, sign-in, registration, password recovery, session handling, and existing account access.
- Member profiles, friendships, follows, groups, membership, posts, conversations, notifications, events, and established premium/ad features.
- Existing Supabase tables, policies, RLS, RPC contracts, storage objects, and production records.
- Existing privacy, blocking, muting, visibility, and discovery exclusions.
- Calls, messaging, and Realtime contracts.
- Android/PWA installation identity and established working call/notification behaviour.

Do not replace real functionality or real member data with mock values, dummy counts, or placeholder interactions.

## 5. What this register does not lock

- Work that has not yet been merged and verified is not automatically considered complete.
- Open PRs and in-progress performance work remain governed by their own review scope and status. In particular, do not treat an open PR as part of the accepted baseline until it is merged.
- Unlocked areas may still be improved, but must not regress any item in this register.
- This register does not authorize a redesign or a broad refactor.

## 6. Required workflow before touching a locked area

1. Identify the exact locked item and the reason the proposed work needs to touch it.
2. Show the user the intended change and the smallest affected scope.
3. Wait for explicit approval naming that area or change.
4. Create a dedicated branch and PR; avoid bundling unrelated changes.
5. Add regression tests for the locked behaviour and run relevant checks.
6. Verify the actual UI at the affected phone, tablet, and desktop sizes as applicable, including both themes.
7. Do not merge or deploy without the user's explicit approval.
8. If merged, update this register only when the user changes the lock or accepts a new completed area.

## 7. Recent accepted work referenced by this register

- PR #438 and #439 — Home post-composer helper-copy cleanup and counter behaviour.
- PR #441 — independent Home interaction-history reads.
- PR #442 — private Messages composer cleanup and counter behaviour.
- PR #443 — Chats back navigation to the inbox.
- PR #444 — initial Messages action-icon styling; the follow-up correction in open PR #445 is not yet locked or considered complete.
- PR #447 — Choose a Friend button text contrast.
- PR #448 — progressive Home opportunity panels.
- PR #449 — mobile Messages inbox viewport fill.

This is a living register. When a new area is completed and explicitly accepted, add it here before treating it as protected from future work.
