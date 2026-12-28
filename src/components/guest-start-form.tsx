"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import styles from "./guest-destination.module.css";
import type { GuestEntryDestination } from "@/lib/guest-access";

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    },
  ) => string;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export function GuestStartForm({
  destination,
  action,
  siteKey,
  disabled = false,
}: {
  destination: GuestEntryDestination;
  action: (formData: FormData) => void | Promise<void>;
  siteKey: string;
  disabled?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");

  useEffect(() => {
    if (!siteKey || !scriptReady || !window.turnstile || !containerRef.current || widgetIdRef.current) return;

    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: siteKey,
      callback: (token) => setCaptchaToken(token),
      "expired-callback": () => setCaptchaToken(""),
      "error-callback": () => setCaptchaToken(""),
    });

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [scriptReady, siteKey]);

  return (
    <>
      {siteKey && (
        <>
          <Script
            src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
            strategy="afterInteractive"
            onReady={() => setScriptReady(true)}
          />
          <div ref={containerRef} className={styles.captcha} aria-label="Security verification" />
        </>
      )}
      <form action={action} className={styles.actions}>
        <input type="hidden" name="destination" value={destination} />
        <input type="hidden" name="captchaToken" value={captchaToken} />
        <button type="submit" className={styles.primaryAction} disabled={disabled || (Boolean(siteKey) && !captchaToken)}>
          Continue as guest
        </button>
      </form>
    </>
  );
}
