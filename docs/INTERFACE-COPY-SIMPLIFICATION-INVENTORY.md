# TIZIBANE Interface Copy Simplification — Inventory

Baseline: `main` at the start of this work. Scope: all 29 App Router page routes. This is an interface-copy inventory, not a content rewrite. Dynamic member posts, group descriptions/rules, comments, announcements, advertising copy supplied by admins, and Spotlight articles remain user/editorial content.

## Editing rules
- Keep one useful page title; remove redundant eyebrow/kicker labels and introductory sentences that repeat it.
- Prefer short action labels and one-line empty states.
- Retain security, privacy, accessibility, payment, moderation, upload constraints, and legally/operationally important instructions.
- Keep screen-reader labels and accessible names even when visually hidden.
- Do not change route structure, feature behavior, navigation, visual styling, or member-generated content.
- Protected: Welcome landing page (`src/app/page.tsx`) and Login/sign-in (`src/app/login/page.tsx`). Their design and copy are not modified in this change.

## Page-by-page inventory

1. `/auth/finish` — H1 is state-dependent (“One more step” / “Welcome to TIZIBANE!”); dynamic status message. Keep because it communicates the auth outcome.
2. `/auth/forgot-password` — “Reset your password.” plus a long explanation of email recovery. Candidate: shorten to “Enter your account email. We’ll send a reset link.” Retain link security.
3. `/auth/reset-password` — “Choose a new password.” plus account-preservation explanation; expired-link state has a long explanation. Candidate: shorten both while retaining invalid/expired/used meaning and minimum-length/matching requirements.
4. `/home/activity` — “Activity”, “Activity is temporarily unavailable”, “It’s quiet for now.” and a description of what will appear. Candidate: empty state “No activity yet.” Keep retry guidance.
5. `/home/announcements/manage` — “Manage announcements”, intro sentence, “New announcement”, publishing behavior explanation, “Content control”, “Announcements”, pinned/total labels and empty state. Retain the important publish-vs-draft notification behavior; remove repeated decorative labels.
6. `/home/announcements` — “Announcements”, “News and updates from the TIZIBANE team”, repeated “TIZIBANE UPDATES / FROM THE TIZIBANE TEAM / OFFICIAL NOTICE” labels and a two-sentence empty state. Candidate: remove repeated labels and shorten empty state.
7. `/home/blocked` — “Blocked members.” and a detailed explanation of blocking behavior, plus repeated “Privacy & Safety / Safety”. Keep the functional privacy explanation, remove duplicated kicker, shorten empty state.
8. `/home/connect` — Spotlight entry route; inventory identifies a Spotlight label. Review rendered child/linked experience before changing.
9. `/home/events` (FUNZONE) — “FUNZONE”, “Make it happen”, “Create a Funzone activity”, “Coming up”, “Upcoming in Funzone”, plus repeated count and empty/error messages. Candidate: use “Create activity” and “Upcoming”; preserve timezone note because it affects event scheduling.
10. `/home/groups/[id]` — Dynamic group name, description, group calls, posts, access, members, governance and rules. Several labels repeat the group context. Keep membership/privacy/rules and upload constraints; remove decorative labels and shorten empty/error prompts.
11. `/home/groups` — “Our Groups”, “Find groups that match your interests”, “Your Groups”, “Discover Groups”, “Manager tools”, and several lengthy empty/search messages. Candidate: “Groups”, remove introductory sentence, shorten empty states.
12. `/home/member/[id]` — Member name, About, Posts, repeated “Your posts / Posts by [name]”, count and empty-state copy. Preserve member bio and posts; remove repeated section wording where redundant.
13. `/home/messages/[id]` — Dynamic conversation route; page wrapper has no independent visible headings. Keep conversation content and accessible labels.
14. `/home/messages` — “Messages”, “Your private chats”, “Chats”, “Start a conversation”, and a multi-sentence tutorial plus four steps. Candidate: remove subtitle/tutorial and let the existing “Choose a friend” action guide the member. Keep call controls and privacy note.
15. `/home/notifications` — “Your inbox”, dynamic Activity/Spotlight topic label, unread count and empty/error copy. Candidate: remove redundant inbox kicker and shorten empty state.
16. `/home` — Duplicate H1 “Community” and “Activity”; “Your community space”, “Together, we build something greater”, “Community overview”, “Stay connected”, “Community activity”, “Discover”, “What’s happening” plus explanatory paragraphs. High-priority removal of repeated marketing and section labels; keep useful feature controls and upload guidance.
17. `/home/people` — “Member directory”, “Grow your community”, “Find people”, “Meet people and find shared interests”, “Your inbox”, “Friend requests”, and a long privacy note. Candidate: remove intro and decorative labels; keep privacy note only if it explains directory visibility.
18. `/home/premium/admin/accounts` — “Member account management” and explanation of deletion/cleanup. Admin-critical; shorten without removing scope or consequence.
19. `/home/premium/admin` — Dense admin page: listing creation, publishing/payment instructions, Spotlight publishing, moderation, deletion audit and empty states. Retain all operational, payment, moderation and deletion warnings; remove decorative labels only and shorten repetitive empty states.
20. `/home/premium` — Advertising page has repeated “Who can sell?”, “Two ways to advertise”, seller descriptions, package explanations, “How it works” steps and CTA. Commercial copy is intentionally explanatory; trim only repeated headings and duplicate descriptions, preserving prices/payment uncertainty and package terms.
21. `/home/profile` — “Account profile”, About, Recent activity, Your moments, and multiple profile/discovery/privacy explanations. Retain privacy and discovery consent details; shorten repetitive helper text without weakening consent.
22. `/home/settings` — “Settings”, “Make TIZIBANE yours”, “Make TIZIBANE work the way you like”, and admin explanation. Candidate: remove both redundant intro lines; retain admin explanation.
23. `/home/stories` — “Stories”, “A moment from your world”, intro sentence, “Create a story”, “Full-screen stories”, “Story viewer”, plus duplicate upload constraints and empty-state explanation. Candidate: remove decorative kicker and redundant intro; keep photo limits and 24-hour expiry.
24. `/login` — “Welcome back.” and sign-in explanation. Protected; no changes.
25. `/` — Welcome/landing page with feature headings/descriptions. Protected; no changes.
26. `/signup` — “Your circle starts here”, intro, password helper and navigation copy. Candidate: remove generic intro, retain password requirement.
27. `/signup/success` — Registration success, confirmation instructions, “One last step”, help heading and recovery instructions. Retain necessary confirmation and recovery steps; concise wording only.
28. `/spotlight/[id]` — Dynamic editorial title/note and branded footer. Keep member/editorial content; footer may be shortened only if redundant.
29. `/spotlight/official/[id]` — Dynamic official title/body and branded footer. Preserve official editorial content and attribution.

## Initial implementation priorities
- Remove duplicated intro/kicker text on functional community pages.
- Shorten empty states to one useful line.
- Remove the Messages tutorial where the UI already exposes “Choose a friend”.
- Keep operational instructions where a mistake could affect privacy, security, scheduling, payments, moderation, uploads, or account recovery.
