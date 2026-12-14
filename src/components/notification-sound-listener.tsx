"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { setRealtimeAuth, reportRealtimeStatus } from "@/lib/realtime-auth";
import {
  notificationSoundKind,
  playNotificationSound,
  unlockNotificationAudio,
  vibrateForNotification,
} from "@/lib/notification-sounds";

type IncomingNotification = {
  id?: string;
  recipient_id?: string;
  actor_id?: string | null;
  kind?: string;
  subject_id?: string | null;
  message_id?: string | null;
};
type InboxMessageEvent = { payload?: { message_id?: string; sender_id?: string; conversation_id?: string } };
type IncomingCall = {
  id: string;
  conversationId: string;
  callType: "audio" | "video";
  callerName: string;
  showOverlay: boolean;
  expiresAt: number;
};
type CallParticipantEvent = {
  call_id?: string;
  conversation_id?: string;
  user_id?: string;
  invited_by?: string;
  status?: string;
};

export function NotificationSoundListener() {
  const pathname = usePathname();
  const router = useRouter();
  const pathnameRef = useRef(pathname);
  const [userId, setUserId] = useState<string | null>(null);
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [portalReady, setPortalReady] = useState(false);
  const [callOverlayBottom, setCallOverlayBottom] = useState(78);
  const [callActionBusy, setCallActionBusy] = useState(false);
  const seenIncomingCallIds = useRef(new Set<string>());
  const seenMessageIds = useRef(new Set<string>());

  useEffect(() => {
    setPortalReady(true);
  }, []);

  // Measure the real fixed navigation shell instead of guessing its height.
  // This includes its padding and the device safe-area inset, and is recalculated
  // after rotation, viewport changes, and navigation size changes.
  useEffect(() => {
    if (!portalReady || !incomingCall?.showOverlay) return;

    const mobileNavigation = document.querySelector<HTMLElement>(".tizibane-mobile-bar");
    const navigationShell = mobileNavigation?.closest<HTMLElement>(".tizibane-sidebar") ?? null;
    const updateCallPosition = () => {
      if (window.matchMedia("(max-width: 820px)").matches && navigationShell) {
        const navigationTop = navigationShell.getBoundingClientRect().top;
        const navigationHeight = Math.max(0, window.innerHeight - navigationTop);
        setCallOverlayBottom(Math.ceil(navigationHeight + 12));
      } else {
        setCallOverlayBottom(18);
      }
    };

    updateCallPosition();
    const observer = navigationShell && typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(updateCallPosition)
      : null;
    if (navigationShell) observer?.observe(navigationShell);
    window.addEventListener("resize", updateCallPosition);
    window.addEventListener("orientationchange", updateCallPosition);
    window.visualViewport?.addEventListener("resize", updateCallPosition);
    window.visualViewport?.addEventListener("scroll", updateCallPosition);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateCallPosition);
      window.removeEventListener("orientationchange", updateCallPosition);
      window.visualViewport?.removeEventListener("resize", updateCallPosition);
      window.visualViewport?.removeEventListener("scroll", updateCallPosition);
    };
  }, [portalReady, incomingCall?.id, incomingCall?.showOverlay]);

  useEffect(() => {
    // Browsers require a real user gesture before background audio can play.
    const unlock = () => { void unlockNotificationAudio(); };
    document.addEventListener("pointerdown", unlock, true);
    document.addEventListener("keydown", unlock, true);
    return () => {
      document.removeEventListener("pointerdown", unlock, true);
      document.removeEventListener("keydown", unlock, true);
    };
  }, []);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const supabase = createClient();
    let alive = true;
    void supabase.auth.getUser().then((result: { data: { user: User | null } }) => {
      if (alive) setUserId(result.data.user?.id ?? null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      setUserId(session?.user?.id ?? null);
      setIncomingCall(null);
      seenIncomingCallIds.current.clear();
      seenMessageIds.current.clear();
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      setIncomingCall(null);
      return;
    }
    const supabase = createClient();
    let inboxChannel: ReturnType<typeof supabase.channel> | null = null;
    let feedChannel: ReturnType<typeof supabase.channel> | null = null;
    let stopped = false;

    const playMessageOnce = (messageId: string | null | undefined, senderId?: string | null, mutedActorIds: Set<string> = new Set<string>()) => {
      if (!messageId || seenMessageIds.current.has(messageId)) return;
      seenMessageIds.current.add(messageId);
      if (seenMessageIds.current.size > 500) {
        const oldest = seenMessageIds.current.values().next().value;
        if (oldest) seenMessageIds.current.delete(oldest);
      }
      if (!senderId || !mutedActorIds.has(senderId)) {
        playNotificationSound("message", false, 6);
        vibrateForNotification();
      }
    };

    const receiveIncomingCall = async (row: CallParticipantEvent): Promise<boolean> => {
      if (stopped || row.status !== "invited" || !row.call_id || !row.conversation_id || !row.invited_by || row.invited_by === userId) return false;
      if (seenIncomingCallIds.current.has(row.call_id)) return true;
      seenIncomingCallIds.current.add(row.call_id);
      const { data: call } = await supabase.from("call_sessions")
        .select("id,conversation_id,started_by,status,call_type,created_at")
        .eq("id", row.call_id)
        .maybeSingle();
      const validStatus = call?.status === "ringing" || call?.status === "active";
      const ageMs = call?.created_at ? Date.now() - new Date(call.created_at).getTime() : Number.POSITIVE_INFINITY;
      if (stopped || !call || !validStatus || ageMs > 90_000 || call.started_by !== row.invited_by) {
        seenIncomingCallIds.current.delete(row.call_id);
        return false;
      }
      const { data: profile } = await supabase.from("profiles")
        .select("display_name").eq("id", row.invited_by).maybeSingle();
      if (stopped) {
        seenIncomingCallIds.current.delete(row.call_id);
        return false;
      }
      const currentConversationId = new URLSearchParams(window.location.search).get("conversation");
      const alreadyInConversation = pathnameRef.current.startsWith("/home/messages")
        && currentConversationId === call.conversation_id;
      setIncomingCall({
        id: call.id,
        conversationId: call.conversation_id,
        callType: call.call_type === "video" ? "video" : "audio",
        callerName: profile?.display_name || "A TIZIBANE member",
        showOverlay: !alreadyInConversation,
        expiresAt: new Date(call.created_at).getTime() + 75_000,
      });
      return true;
    };

    let recoveryInFlight: Promise<void> | null = null;
    const recoverPendingCalls = async () => {
      if (stopped || recoveryInFlight) return;
      recoveryInFlight = (async () => {
        const { data: pendingInvites, error } = await supabase.from("call_participants")
          .select("call_id,conversation_id,invited_by,status,created_at")
          .eq("user_id", userId)
          .eq("status", "invited")
          .neq("invited_by", userId)
          .order("created_at", { ascending: false })
          .limit(10);
        if (error) {
          console.warn("[TIZIBANE calls] pending-invite recovery failed", { code: error.code, message: error.message });
          return;
        }
        for (const invite of pendingInvites ?? []) {
          if (stopped) return;
          await receiveIncomingCall(invite);
        }
      })();
      try {
        await recoveryInFlight;
      } catch (error) {
        console.warn("[TIZIBANE calls] pending-invite recovery threw", {
          detail: error instanceof Error ? error.message : String(error),
        });
      } finally {
        recoveryInFlight = null;
      }
    };

    const connect = async () => {
      try {
        // Refresh/attach the current JWT before either channel subscribes.
        await setRealtimeAuth(supabase, "inbox:" + userId);
        if (stopped) return;

        const { data: mutedRows } = await supabase.from("member_preferences")
          .select("member_id").eq("owner_id", userId).eq("muted", true);
        const mutedActorIds = new Set<string>((mutedRows ?? []).map((row: { member_id: string }) => row.member_id));
        if (stopped) return;

        // Keep server-originated inbox broadcasts private and recipient-scoped.
        inboxChannel = supabase.channel("inbox:" + userId, { config: { private: true } });
        inboxChannel
          .on("broadcast", { event: "message" }, (event: InboxMessageEvent) => {
            playMessageOnce(event.payload?.message_id, event.payload?.sender_id, mutedActorIds);
            if (pathnameRef.current.startsWith("/home/messages")) router.refresh();
          })
          .subscribe((status: string, error?: Error) => reportRealtimeStatus("inbox:" + userId, status, error));

        // Independent public topic: Postgres RLS still limits every row to its recipient.
        // This delivers message sounds even when the private inbox broadcast is rejected.
        feedChannel = supabase.channel("notification-feed:" + userId, { config: { private: false } });
        feedChannel
          .on("postgres_changes", {
            event: "INSERT", schema: "public", table: "notifications",
            filter: "recipient_id=eq." + userId,
          }, (payload: { new: IncomingNotification }) => {
            const notification = payload.new;
            if (!notification || notification.recipient_id !== userId) return;
            if (notification.kind === "message") {
              // The message_id shared by the trigger and inbox broadcast deduplicates both routes.
              playMessageOnce(notification.message_id ?? notification.id, notification.actor_id, mutedActorIds);
              if (pathnameRef.current.startsWith("/home/messages")) router.refresh();
              return;
            }
            if (notification.actor_id && mutedActorIds.has(notification.actor_id)) return;
            playNotificationSound(notificationSoundKind(notification.kind ?? ""), false, 6);
            vibrateForNotification();
            if (pathnameRef.current === "/home/notifications") router.refresh();
          })
          .on("postgres_changes", {
            event: "*", schema: "public", table: "call_participants",
            filter: "user_id=eq." + userId,
          }, (payload: { eventType?: string; new: CallParticipantEvent }) => {
            const participant = payload.new;
            if (participant.user_id !== userId) return;
            if (participant.status !== "invited") {
              setIncomingCall((current) => current?.id === participant.call_id ? null : current);
              return;
            }
            if (payload.eventType === "INSERT" || payload.eventType === "UPDATE") {
              void receiveIncomingCall(participant);
            }
          })
          .on("postgres_changes", {
            event: "UPDATE", schema: "public", table: "call_sessions",
          }, (payload: { new: { id?: string; status?: string } }) => {
            if (payload.new.status !== "ringing" && payload.new.status !== "active") {
              setIncomingCall((current) => current?.id === payload.new.id ? null : current);
            }
          })
          .subscribe((status: string, error?: Error) => reportRealtimeStatus("notification-feed:" + userId, status, error));

        void recoverPendingCalls();
      } catch (error) {
        console.error("[TIZIBANE Realtime] connection setup failed", {
          topic: "inbox:" + userId,
          detail: error instanceof Error ? error.message : String(error),
        });
      }
    };

    void connect();
    const recoveryTimer = window.setInterval(() => { void recoverPendingCalls(); }, 12_000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") void recoverPendingCalls();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      stopped = true;
      window.clearInterval(recoveryTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (inboxChannel) void supabase.removeChannel(inboxChannel);
      if (feedChannel) void supabase.removeChannel(feedChannel);
    };
  }, [router, userId]);

  useEffect(() => {
    if (!incomingCall) return;
    const kind = incomingCall.callType === "video" ? "video_call" : "voice_call";
    playNotificationSound(kind);
    vibrateForNotification();
    const interval = window.setInterval(() => {
      playNotificationSound(kind);
      vibrateForNotification();
    }, 2400);
    const expiry = window.setTimeout(() => {
      setIncomingCall((current) => current?.id === incomingCall.id ? null : current);
    }, Math.max(0, incomingCall.expiresAt - Date.now()));
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(expiry);
    };
  }, [incomingCall?.id, incomingCall?.callType]);

  const openIncomingCall = () => {
    if (!incomingCall) return;
    const destination = "/home/messages?conversation=" + encodeURIComponent(incomingCall.conversationId) + "&answerCall=" + encodeURIComponent(incomingCall.id);
    setIncomingCall(null);
    router.push(destination);
  };

  const declineIncomingCall = async () => {
    if (!incomingCall || callActionBusy) return;
    setCallActionBusy(true);
    try {
      const response = await fetch("/api/calls/" + incomingCall.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "decline" }),
      });
      if (response.ok) setIncomingCall(null);
      else console.error("[TIZIBANE calls] decline failed", { callId: incomingCall.id, status: response.status });
    } finally {
      setCallActionBusy(false);
    }
  };

  return (
    <>
      {portalReady && incomingCall?.showOverlay && createPortal((
        <aside
          className="tizibane-incoming-call-notification"
          role="alertdialog"
          aria-label="Incoming call"
          aria-live="assertive"
          style={{
            position: "fixed", zIndex: 120, right: 18, bottom: callOverlayBottom,
            maxHeight: `calc(100dvh - ${callOverlayBottom}px - 16px)`, overflowY: "auto",
            width: "min(390px, calc(100vw - 36px))", padding: 19,
            borderRadius: 20, border: "1px solid rgba(222,180,245,.55)",
            background: "linear-gradient(145deg,#321b43,#171020)",
            color: "#fff", boxShadow: "0 22px 70px rgba(0,0,0,.5)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span aria-hidden="true" style={{ width: 42, height: 42, borderRadius: 14, display: "grid", placeItems: "center", background: "rgba(221,183,244,.16)", fontSize: 21 }}>
              {incomingCall.callType === "video" ? "▣" : "☎"}
            </span>
            <div style={{ minWidth: 0 }}>
              <strong style={{ display: "block", fontSize: 15 }}>Incoming {incomingCall.callType} call</strong>
              <span style={{ display: "block", marginTop: 3, color: "rgba(255,255,255,.76)", fontSize: 13 }}>{incomingCall.callerName} is calling you</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
            <button type="button" onClick={openIncomingCall} style={{ flex: 1, border: 0, borderRadius: 999, padding: "11px 14px", color: "#24122e", background: "#f0d8ff", fontWeight: 750, cursor: "pointer" }}>
              Answer call
            </button>
            <button type="button" onClick={() => void declineIncomingCall()} disabled={callActionBusy} style={{ border: "1px solid rgba(255,255,255,.3)", borderRadius: 999, padding: "11px 15px", color: "#fff", background: "rgba(255,255,255,.08)", fontWeight: 650, cursor: callActionBusy ? "wait" : "pointer" }}>
              {callActionBusy ? "Please wait…" : "Decline"}
            </button>
          </div>
        </aside>
        ), document.body)}
    </>
  );
}
