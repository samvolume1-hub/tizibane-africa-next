"use client";

import { useEffect } from "react";

const MENU_SELECTOR = [
  ".content-more-panel",
  ".tizibane-mobile-more-panel",
  ".tizibane-mobile-nav-menu",
  ".person-more-menu",
  ".report-menu-popover",
  "[role='menu']",
  "[class*='dropdown-menu']",
  "[class*='DropdownMenu']",
  "[class*='menu-panel']",
  "[class*='MenuPanel']",
].join(",");

const EDGE_GAP = 8;
const VIEWPORT_GAP = 10;

type InlineStyleSnapshot = {
  value: string;
  priority: string;
};

const ORIGINAL_MENU_STYLES = new WeakMap<HTMLElement, Map<string, InlineStyleSnapshot>>();
const POSITIONED_STYLE_PROPERTIES = [
  "position", "z-index", "width", "min-width", "max-width", "left", "right", "top",
  "bottom", "transform", "max-height",
];

function findTrigger(menu: HTMLElement): HTMLElement | null {
  const details = menu.closest("details");
  const summary = details?.querySelector<HTMLElement>(":scope > summary");
  if (summary) return summary;

  const controlledId = menu.id;
  if (controlledId) {
    const controlled = menu.ownerDocument.querySelector<HTMLElement>(
      "[aria-controls=\"" + CSS.escape(controlledId) + "\"]",
    );
    if (controlled) return controlled;
  }

  const owner = menu.closest(
    ".report-control, [data-dropdown-root], [data-menu-root], .person-more-actions",
  );
  return owner?.querySelector<HTMLElement>(
    "button[aria-haspopup], button[aria-expanded='true'], [role='button'][aria-expanded='true']",
  ) ?? owner?.querySelector<HTMLElement>("button, [role='button']") ?? null;
}

function isVisible(menu: HTMLElement): boolean {
  const style = window.getComputedStyle(menu);
  const rect = menu.getBoundingClientRect();
  return style.display !== "none" && style.visibility !== "hidden" &&
    rect.width > 0 && rect.height > 0;
}

function resetPlacement(menu: HTMLElement): void {
  menu.classList.remove("tz-menu-viewport-positioned");
  const originalStyles = ORIGINAL_MENU_STYLES.get(menu);
  if (originalStyles) {
    for (const property of POSITIONED_STYLE_PROPERTIES) {
      const original = originalStyles.get(property);
      if (original?.value) {
        menu.style.setProperty(property, original.value, original.priority);
      } else {
        menu.style.removeProperty(property);
      }
    }
    ORIGINAL_MENU_STYLES.delete(menu);
  }
  delete menu.dataset.viewportPlacement;
}

function placeMenu(menu: HTMLElement, appRoot: HTMLElement): void {
  // The manager must never reposition controls belonging to an active Jitsi
  // call. Restore only menus that this manager itself had previously changed.
  if (document.body.classList.contains("tizibane-call-active")) {
    if (ORIGINAL_MENU_STYLES.has(menu)) resetPlacement(menu);
    return;
  }

  const trigger = findTrigger(menu);
  // Menus rendered through portals may live under document.body rather than
  // inside the app grid. Only manage them when their trigger belongs to TIZIBANE.
  if (!appRoot.contains(menu) && (!trigger || !appRoot.contains(trigger))) return;

  if (!isVisible(menu) || !trigger) {
    resetPlacement(menu);
    return;
  }

  const triggerRect = trigger.getBoundingClientRect();
  const before = menu.getBoundingClientRect();
  if (!ORIGINAL_MENU_STYLES.has(menu)) {
    ORIGINAL_MENU_STYLES.set(
      menu,
      new Map(POSITIONED_STYLE_PROPERTIES.map((property) => [
        property,
        {
          value: menu.style.getPropertyValue(property),
          priority: menu.style.getPropertyPriority(property),
        },
      ])),
    );
  }

  const visualViewport = window.visualViewport;
  const viewportLeft = visualViewport?.offsetLeft ?? 0;
  const viewportTop = visualViewport?.offsetTop ?? 0;
  const viewportWidth = visualViewport?.width ?? document.documentElement.clientWidth;
  const viewportHeight = visualViewport?.height ?? window.innerHeight;
  const triggerTop = triggerRect.top - viewportTop;
  const triggerBottom = triggerRect.bottom - viewportTop;
  const triggerRight = triggerRect.right - viewportLeft;
  const maxWidth = Math.max(0, viewportWidth - VIEWPORT_GAP * 2);
  const width = Math.min(Math.max(before.width, 190), maxWidth);

  menu.classList.add("tz-menu-viewport-positioned");
  // Inline important geometry must beat older high-specificity mobile menu
  // rules. Every property and its original priority is restored on close.
  menu.style.setProperty("position", "fixed", "important");
  menu.style.setProperty("z-index", "12000", "important");
  menu.style.setProperty("width", String(width) + "px", "important");
  menu.style.setProperty("min-width", "0", "important");
  menu.style.setProperty("max-width", String(maxWidth) + "px", "important");
  menu.style.setProperty("left", "0", "important");
  menu.style.setProperty("right", "auto", "important");
  menu.style.setProperty("top", "0", "important");
  menu.style.setProperty("bottom", "auto", "important");
  menu.style.setProperty("transform", "none", "important");

  const measured = menu.getBoundingClientRect();
  const naturalHeight = Math.max(measured.height, menu.scrollHeight);
  const below = Math.max(0, viewportHeight - triggerBottom - EDGE_GAP - VIEWPORT_GAP);
  const above = Math.max(0, triggerTop - EDGE_GAP - VIEWPORT_GAP);
  const openAbove = naturalHeight > below && above > below;
  const available = openAbove ? above : below;
  const height = Math.min(naturalHeight, available);
  const top = openAbove
    ? Math.max(VIEWPORT_GAP, triggerTop - height - EDGE_GAP)
    : Math.max(VIEWPORT_GAP, Math.min(viewportHeight - VIEWPORT_GAP - height, triggerBottom + EDGE_GAP));
  const desiredLeft = menu.matches(".tizibane-mobile-nav-menu")
    ? triggerRect.left + triggerRect.width / 2 - viewportLeft - width / 2
    : triggerRight - width;
  const left = Math.max(
    VIEWPORT_GAP,
    Math.min(desiredLeft, viewportWidth - width - VIEWPORT_GAP),
  );

  menu.style.setProperty("left", String(left) + "px", "important");
  menu.style.setProperty("top", String(top) + "px", "important");
  // This inline limit intentionally wins over the CSS fallback so a menu
  // near a viewport edge can use the actual space available on that side.
  menu.style.setProperty("max-height", String(Math.max(0, Math.min(height, viewportHeight - VIEWPORT_GAP * 2))) + "px", "important");
  menu.dataset.viewportPlacement = openAbove ? "top" : "bottom";
}

export function DropdownMenuPlacement() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".app-layout");
    if (!root) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      document.body.querySelectorAll<HTMLElement>(MENU_SELECTOR).forEach((menu) => placeMenu(menu, root));
    };
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        "open", "hidden", "aria-expanded", "aria-hidden", "data-state", "data-open", "class",
      ],
    });

    document.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);
    schedule();

    return () => {
      observer.disconnect();
      document.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
      if (frame) window.cancelAnimationFrame(frame);
      document.body.querySelectorAll<HTMLElement>(".tz-menu-viewport-positioned").forEach((menu) => {
        const trigger = findTrigger(menu);
        if (root.contains(menu) || (trigger && root.contains(trigger))) resetPlacement(menu);
      });
    };
  }, []);

  return null;
}
