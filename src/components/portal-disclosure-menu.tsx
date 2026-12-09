"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

type Props = {
  className: string;
  triggerClassName: string;
  trigger: ReactNode;
  triggerLabel: string;
  triggerTitle?: string;
  panelClassName: string;
  children: ReactNode;
};

/**
 * A disclosure whose panel is rendered at document.body, outside glass cards
 * and other ancestors that can establish containing blocks or clip overflow.
 * The placement controller can then position the panel against the viewport.
 */
export function PortalDisclosureMenu({
  className,
  triggerClassName,
  trigger,
  triggerLabel,
  triggerTitle,
  panelClassName,
  children,
}: Props) {
  const id = useId();
  const triggerId = `tz-menu-trigger-${id}`;
  const panelId = `tz-menu-panel-${id}`;
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const keyboardOpening = useRef(false);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !keyboardOpening.current) return;
    keyboardOpening.current = false;
    panelRef.current?.querySelector<HTMLElement>(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )?.focus();
  }, [open]);

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      keyboardOpening.current = !open;
    }
    if (event.key === "Tab" && open && !event.shiftKey) {
      const first = panelRef.current?.querySelector<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (first) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  return (
    <div ref={rootRef} className={className} data-open={open ? "true" : "false"}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        className={triggerClassName}
        aria-label={triggerLabel}
        aria-title={triggerTitle}
        title={triggerTitle}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={panelId}
        onKeyDown={handleTriggerKeyDown}
        onClick={() => setOpen((value) => !value)}
      >
        {trigger}
      </button>
      {mounted && open && createPortal(
        <div
          ref={panelRef}
          id={panelId}
          className={panelClassName}
          aria-labelledby={triggerId}
          role="region"
        >
          {children}
        </div>,
        document.body,
      )}
    </div>
  );
}
