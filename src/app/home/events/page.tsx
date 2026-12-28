import { CommunityNavigation } from "@/components/community-navigation";
import { GuestDestinationView } from "@/components/guest-destination";
import { PendingIconButton } from "@/components/pending-icon-button";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createEvent, updateAttendance, cancelAttendance } from "../event-actions";
import { RoyaltyMusicHubCarousel } from "@/components/royalty-music-hub-carousel";
import { RoyaltyYouTubeShowcase } from "@/components/royalty-website-sections";
import { EventManagementMenu } from "./event-management-menu";
import TimezoneOffsetField from "./timezone-offset-field";

export const dynamic = "force-dynamic";

type Event = {
  id: string;
  organizer_id: string;
  group_id: string | null;
  name: string;
  description: string;
  category: string;
  location: string;
  starts_at: string;
  ends_at: string;
  is_public: boolean;
};
type Attendance = { event_id: string; user_id: string; response: string };
type AttendeeProfile = { id: string; display_name: string | null };

function dateLabel(value: string) {
  return new Date(value).toLocaleString("en-ZM", { dateStyle: "medium", timeStyle: "short" });
}

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; created?: string; responded?: string; cancelled?: string; updated?: string; deleted?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/guest/start?destination=community");
  if (user.is_anonymous) return <GuestDestinationView destination="funzone" />;

  const [
    { data: rows, error },
    { data: ownedGroups },
    { data: moderatorRows },
    { data: activeMemberships },
    { data: isAdmin },
  ] = await Promise.all([
    supabase.from("events")
      .select("id,organizer_id,group_id,name,description,category,location,starts_at,ends_at,is_public")
      .gte("ends_at", new Date().toISOString())
      .order("starts_at", { ascending: true })
      .limit(60),
    supabase.from("groups").select("id,name,owner_id").eq("owner_id", user.id),
    supabase.from("group_members").select("group_id")
      .eq("user_id", user.id).eq("status", "active").in("role", ["owner", "moderator"]),
    supabase.from("group_members").select("group_id")
      .eq("user_id", user.id).eq("status", "active"),
    supabase.rpc("is_current_platform_admin"),
  ]);

  const manageableIds = [...new Set([
    ...(ownedGroups ?? []).map((group) => group.id as string),
    ...(moderatorRows ?? []).map((membership) => membership.group_id as string),
  ])];
  const manageableGroupIds = new Set(manageableIds);
  const activeGroupIds = new Set((activeMemberships ?? []).map((membership) => membership.group_id as string));
  const events = (rows ?? []) as Event[];
  const eventIds = events.map((event) => event.id);
  const eventGroupIds = [...new Set(events.flatMap((event) => event.group_id ? [event.group_id] : []))];
  const [manageableGroupsResult, eventGroupsResult] = await Promise.all([
    manageableIds.length
      ? supabase.from("groups").select("id,name,owner_id").in("id", manageableIds)
      : Promise.resolve({ data: [] }),
    eventGroupIds.length
      ? supabase.from("groups").select("id,name").in("id", eventGroupIds)
      : Promise.resolve({ data: [] }),
  ]);
  const manageableGroups = manageableGroupsResult.data;
  const eventGroups = eventGroupsResult.data;
  const groupNameById = new Map([
    ...(manageableGroups ?? []).map((group) => [group.id, group.name] as const),
    ...(eventGroups ?? []).map((group) => [group.id, group.name] as const),
  ]);

  let attendance: Attendance[] = [];
  let attendanceError = false;
  if (eventIds.length) {
    const pageSize = 1000;
    for (let from = 0; ; from += pageSize) {
      const result = await supabase.from("event_attendance")
        .select("event_id,user_id,response")
        .in("event_id", eventIds)
        .order("event_id", { ascending: true })
        .order("user_id", { ascending: true })
        .range(from, from + pageSize - 1);
      if (result.error) {
        attendanceError = true;
        break;
      }
      const page = (result.data ?? []) as Attendance[];
      attendance.push(...page);
      if (page.length < pageSize) break;
    }
  }

  const attendeeIds = [...new Set(attendance.map((entry) => entry.user_id))];
  let attendeeProfiles: AttendeeProfile[] = [];
  const profileBatchSize = 500;
  for (let from = 0; from < attendeeIds.length; from += profileBatchSize) {
    const profileBatch = attendeeIds.slice(from, from + profileBatchSize);
    const { data } = await supabase.from("profiles")
      .select("id,display_name")
      .in("id", profileBatch);
    attendeeProfiles.push(...((data ?? []) as AttendeeProfile[]));
  }

  const profileById = new Map(attendeeProfiles.map((profile) => [profile.id, profile]));
  const attendanceByEvent = new Map<string, Attendance[]>();
  for (const entry of attendance) {
    const current = attendanceByEvent.get(entry.event_id) ?? [];
    current.push(entry);
    attendanceByEvent.set(entry.event_id, current);
  }

  return (
    <main className="app-layout events-page">
      <CommunityNavigation active="events" />
      <section className="app-main">
        <header className="topbar">
          <Link href="/home" className="back-link">← Community home</Link>
          
        </header>
        <div className="app-content">
          <section className="welcome groups-welcome">
            <img className="photo-backdrop" src="/images/TJGQqBIoB8TE7nFx0yNv5FKE0KywI8NCXQPo9sPxTRz7GL3wDoS9X3Yr_oCbox8P1v8wsw95DLhOhb2y-lW2WxJs1DA_L2cAAF-nZee_Hn-9J0828avLeqAN2f8qhb8KqFGS3GL2-OSa4d93-JHwulzMfWmcdsoVmNITjKM0vOxcmD1BfCRX_o5Z5CcNJ8TW.jpg" alt="" aria-hidden="true" loading="eager" />
            <h1 style={{ fontWeight: 800 }}>FUNZONE</h1>
          </section>

          {params.error && <div className="notice" role="alert">{params.error}</div>}
          {params.created && <div className="notice" role="status">Your Funzone activity has been published.</div>}
          {params.responded && <div className="notice" role="status">Your Funzone response has been saved.</div>}
          {params.cancelled && <div className="notice" role="status">Your Funzone response has been removed.</div>}
          {params.updated && <div className="notice" role="status">Your Funzone activity has been updated.</div>}
          {params.deleted && <div className="notice" role="status">The Funzone activity has been cancelled.</div>}

          <article className="module-section funzone-featured-post" aria-labelledby="funzone-featured-title">
            <div className="section-title-row">
              <div>
                <span className="eyebrow">FEATURED PARTNER</span>
                <h2 id="funzone-featured-title">Royalty Music Hub</h2>
              </div>
            </div>
            <p>Discover music, live performances and a community built around the sound.</p>
            <RoyaltyMusicHubCarousel />
          </article>

          <RoyaltyYouTubeShowcase />

          <section id="event-create" className="module-section events-create-section">
            <div className="section-title-row">
              <div><h2>Create activity</h2></div>
            </div>
            <form action={createEvent} className="module-form">
              <TimezoneOffsetField />
              <div className="field">
                <label htmlFor="event-name">Funzone activity name</label>
                <input id="event-name" name="name" minLength={2} maxLength={100} required placeholder="e.g. Lusaka Community Meetup" />
              </div>
              <div className="field">
                <label htmlFor="event-description">Description</label>
                <textarea id="event-description" name="description" rows={3} maxLength={2000} placeholder="What should attendees know?" />
              </div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="event-category">Category</label>
                  <input id="event-category" name="category" maxLength={60} defaultValue="Community" />
                </div>
                <div className="field">
                  <label htmlFor="event-location">Location</label>
                  <input id="event-location" name="location" maxLength={160} placeholder="Venue or online" />
                </div>
                <div className="field">
                  <label htmlFor="event-group">Group (optional)</label>
                  <select id="event-group" name="group_id" defaultValue="">
                    <option value="">Personal or community activity</option>
                    {(manageableGroups ?? []).map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
                  </select>
                  <small>Only groups you own or moderate are available.</small>
                </div>
                <div className="field">
                  <label htmlFor="event-start">Starts</label>
                  <input id="event-start" name="starts_at" type="datetime-local" required />
                </div>
                <div className="field">
                  <label htmlFor="event-end">Ends</label>
                  <input id="event-end" name="ends_at" type="datetime-local" required />
                </div>
                <div className="field">
                  <label htmlFor="event-public">Visibility</label>
                  <select id="event-public" name="is_public">
                    <option value="true">Public activity</option>
                    <option value="false">Private · group members only</option>
                  </select>
                </div>
              </div>
              <p className="field-help">Activity times are saved using your device's local timezone.</p>
              <PendingIconButton className="btn btn-primary" label="Publish Funzone activity" pendingLabel="Publishing…">Publish activity</PendingIconButton>
            </form>
          </section>

          <div className="feed-heading">
            <div><h2>Upcoming</h2></div>
            <span className="muted">{events.length} activities</span>
          </div>

          {error ? (
            <div className="module"><h3>FUNZONE is temporarily unavailable</h3><p>Please refresh in a moment.</p></div>
          ) : events.length === 0 ? (
            <div className="empty-state"><div className="empty-symbol">◇</div><h3>No activities yet.</h3></div>
          ) : (
            <div className="event-list">
              {events.map((event) => {
                const own = event.organizer_id === user.id;
                const response = (attendanceByEvent.get(event.id) ?? []).find((entry) => entry.user_id === user.id)?.response;
                const eventResponses = attendanceByEvent.get(event.id) ?? [];
                const canRespond = event.is_public || (Boolean(event.group_id) && activeGroupIds.has(event.group_id!));
                const canManage = own || (Boolean(event.group_id) && manageableGroupIds.has(event.group_id!)) || Boolean(isAdmin);

                return (
                  <article id={"event-" + event.id} className="event-card" key={event.id}>
                    <div className="event-date">
                      <span>{new Date(event.starts_at).toLocaleDateString("en-ZM", { day: "2-digit" })}</span>
                      <small>{new Date(event.starts_at).toLocaleDateString("en-ZM", { month: "short" })}</small>
                    </div>
                    <div className="event-details">
                      <div className="event-kicker">
                        {event.category || "Community"} · {event.group_id ? "Group: " + (groupNameById.get(event.group_id) || "Group") : event.is_public ? "Public" : "Private"}
                      </div>
                      <h3>{event.name}</h3>
                      <p>{event.description || "A community gathering."}</p>
                      <div className="event-meta">
                        {dateLabel(event.starts_at)} – {dateLabel(event.ends_at)}{event.location ? ` · ${event.location}` : ""}
                      </div>
                      <div className="event-rsvp-list" aria-label="Funzone responses">
                        <strong>RSVPs{attendanceError ? "" : ` (${eventResponses.length})`}</strong>
                        {attendanceError ? (
                          <p>Responses are temporarily unavailable.</p>
                        ) : eventResponses.length === 0 ? (
                          <p>No responses yet.</p>
                        ) : (
                          <ul>
                            {eventResponses.map((entry) => (
                              <li key={entry.user_id}>
                                <span>{profileById.get(entry.user_id)?.display_name || "Member"}</span>
                                <small>{entry.response === "going" ? "Going" : "Interested"}</small>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                    <div className="event-actions">
                      {canManage && <EventManagementMenu event={{
                        id: event.id,
                        name: event.name,
                        description: event.description,
                        category: event.category,
                        location: event.location,
                        startsAt: event.starts_at,
                        endsAt: event.ends_at,
                        isPublic: event.is_public,
                      }} />}
                      {own ? (
                        <span className="member-state">Your activity</span>
                      ) : response ? (
                        <>
                          <span className="member-state">{response === "going" ? "You are going" : "Interested"}</span>
                          <form action={cancelAttendance}>
                            <input type="hidden" name="event_id" value={event.id} />
                            <PendingIconButton className="text-action muted-action" label="Remove event response" pendingLabel="Removing…">Remove response</PendingIconButton>
                          </form>
                        </>
                      ) : canRespond ? (
                        <>
                          <form action={updateAttendance}>
                            <input type="hidden" name="event_id" value={event.id} />
                            <input type="hidden" name="response" value="going" />
                            <PendingIconButton className="btn btn-primary" label="RSVP going" pendingLabel="Saving…">I’m going</PendingIconButton>
                          </form>
                          <form action={updateAttendance}>
                            <input type="hidden" name="event_id" value={event.id} />
                            <input type="hidden" name="response" value="interested" />
                            <PendingIconButton className="text-action" label="RSVP interested" pendingLabel="Saving…">Interested</PendingIconButton>
                          </form>
                        </>
                      ) : <span className="member-state">Private</span>}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
