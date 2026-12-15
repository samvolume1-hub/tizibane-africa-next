"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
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
  closeOnPanelClick?: boolean;
};

/**
 * Render disclosure content at document.body so card glass effects and
 * overflow clipping cannot trap a viewport-positioned menu.
 */
export function PortalDisclosureMenu({
  className,
  triggerClassName,
  trigger,
  triggerLabel,
  triggerTitle,
  panelClassName,
  children,
  closeOnPanelClick = false,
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

  function isFocusWithinDisclosure(target: EventTarget | null): boolean {
    if (!(target instanceof Node)) return false;
    if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return true;
    if (!(target instanceof Element) || !panelRef.current?.id) return false;
    const portal = target.closest<HTMLElement>("[data-portal-menu-ancestors]");
    const ancestors = portal?.dataset.portalMenuAncestors?.split(" ").filter(Boolean) ?? [];
    return ancestors.includes(panelRef.current.id);
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (!open || isFocusWithinDisclosure(event.relatedTarget)) return;
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      const clickedPortal = target instanceof Element
        ? target.closest<HTMLElement>("[data-portal-menu-ancestors]")
        : null;
      const ancestors = clickedPortal?.dataset.portalMenuAncestors?.split(" ").filter(Boolean) ?? [];
      if (panelRef.current?.id && ancestors.includes(panelRef.current.id)) return;
      setOpen(false);
    };
    const handleCloseAll = () => setOpen(false);
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("tizibane:close-portal-menus", handleCloseAll);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("tizibane:close-portal-menus", handleCloseAll);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !keyboardOpening.current) return;
    keyboardOpening.current = false;
    panelRef.current?.querySelector<HTMLElement>(
      'button:not([disabled]), summary, a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )?.focus();
  }, [open]);

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        keyboardOpening.current = true;
        setOpen(true);
      } else {
        panelRef.current?.querySelector<HTMLElement>(
          'button:not([disabled]), summary, a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )?.focus();
      }
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      keyboardOpening.current = !open;
    }
    if (event.key === "Tab" && open && !event.shiftKey) {
      const first = panelRef.current?.querySelector<HTMLElement>(
        'button:not([disabled]), summary, a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (first) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  const parentPanel = rootRef.current?.closest<HTMLElement>("[data-portal-menu-panel]");
  const portalAncestors = [
    parentPanel?.id,
    parentPanel?.dataset.portalMenuAncestors,
  ].filter(Boolean).join(" ");
  const portalAppOwned = Boolean(
    rootRef.current?.closest(".app-layout") || parentPanel?.dataset.portalMenuAppOwned === "true",
  );

  return (
    <div ref={rootRef} className={className} data-open={open ? "true" : "false"} onBlur={handleBlur}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        className={triggerClassName}
        data-control-appearance="menu-trigger"
        aria-label={triggerLabel}
        title={triggerTitle}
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
          data-portal-menu-panel="true"
          data-portal-menu-ancestors={portalAncestors}
          data-portal-menu-app-owned={portalAppOwned ? "true" : "false"}
          onClick={(event) => {
            if (!closeOnPanelClick) return;
            if (event.target instanceof Element && event.target.closest("button, a")) {
              setOpen(false);
            }
          }}
        >
          {children}
        </div>,
        document.body,
      )}
    </div>
  );
}
