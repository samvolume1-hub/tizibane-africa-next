"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { markNotificationReadById } from "@/app/home/notification-actions";

export function NotificationDestinationLink({
  notificationId,
  href,
  className,
  children,
  style,
}: {
  notificationId: string;
  href: string;
  className?: string;
  children: ReactNode;
  style?: CSSProperties;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);

  return (
    <>
      <Link
        href={href}
        className={className}
        style={style}
        aria-busy={pending}
        onClick={(event) => {
          event.preventDefault();
          if (pending) return;
          setError(false);
          startTransition(async () => {
            try {
              const result = await markNotificationReadById(notificationId);
              if (!result.ok) {
                setError(true);
                return;
              }
              window.dispatchEvent(new Event("tizibane:notifications-read"));
              router.push(href);
            } catch {
              setError(true);
            }
          });
        }}
      >
        {children}
      </Link>
      {error && <span role="alert" className="field-help">This notification could not be updated. Please try again.</span>}
    </>
  );
}
