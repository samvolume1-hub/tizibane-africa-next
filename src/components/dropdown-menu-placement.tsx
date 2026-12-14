"use client";

import { useEffect } from "react";
import { calculateViewportMenuPlacement } from "@/lib/dropdown-menu-placement-geometry";

const MENU_SELECTOR = [
  ".content-more-panel",
  ".person-more-menu",
  ".report-menu-popover",
  "[role='menu']",
  "[class*='dropdown-menu']",
  "[class*='DropdownMenu']",
  "[class*='menu-panel']",
  "[class*='MenuPanel']",
].join(",");

const POSITIONED_STYLE_PROPERTIES = [
  "position", "z-index", "box-sizing", "width", "min-width", "max-width", "left", "right", "top",
  "bottom", "transform", "max-height",
];

type InlineStyleSnapshot = {
  value: string;
  priority: string;
};

const ORIGINAL_MENU_STYLES = new WeakMap<HTMLElement, Map<string, InlineStyleSnapshot>>();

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

function placeMenu(menu: HTMLElement, appRoot: HTMLElement): boolean {
  if (document.body.classList.contains("tizibane-call-active")) {
    if (ORIGINAL_MENU_STYLES.has(menu)) resetPlacement(menu);
    return false;
  }

  const trigger = findTrigger(menu);
  // Portal panels are outside .app-layout, so their trigger is the ownership boundary.
  const triggerOwnedByPortal = Boolean(
    trigger?.closest("[data-portal-menu-panel][data-portal-menu-app-owned=\"true\"]"),
  );
  if (!appRoot.contains(menu) && (!trigger || (!appRoot.contains(trigger) && !triggerOwnedByPortal))) return false;

  if (!isVisible(menu) || !trigger) {
    resetPlacement(menu);
    return false;
  }

  const triggerRect = trigger.getBoundingClientRect();
  const menuRect = menu.getBoundingClientRect();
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
  const viewport = {
    offsetLeft: visualViewport?.offsetLeft ?? 0,
    offsetTop: visualViewport?.offsetTop ?? 0,
    width: visualViewport?.width ?? document.documentElement.clientWidth,
    height: visualViewport?.height ?? window.innerHeight,
  };
  const isReportMenu = menu.matches(".report-menu-popover");
  const placement = calculateViewportMenuPlacement({
    trigger: {
      top: triggerRect.top,
      right: triggerRect.right,
      bottom: triggerRect.bottom,
      left: triggerRect.left,
      width: triggerRect.width,
    },
    naturalWidth: Math.max(menuRect.width, menu.scrollWidth),
    naturalHeight: Math.max(menuRect.height, menu.scrollHeight),
    viewport,
    alignment: "end",
    minWidth: isReportMenu ? 150 : 190,
    maxWidth: isReportMenu ? 190 : 260,
  });

  menu.classList.add("tz-menu-viewport-positioned");
  menu.style.setProperty("position", "fixed", "important");
  menu.style.setProperty("z-index", "12000", "important");
  menu.style.setProperty("box-sizing", "border-box", "important");
  menu.style.setProperty("width", String(placement.width) + "px", "important");
  menu.style.setProperty("min-width", "0", "important");
  menu.style.setProperty("max-width", String(placement.maxWidth) + "px", "important");
  menu.style.setProperty("left", String(placement.left) + "px", "important");
  menu.style.setProperty("right", "auto", "important");
  menu.style.setProperty("top", String(placement.top) + "px", "important");
  menu.style.setProperty("bottom", "auto", "important");
  menu.style.setProperty("transform", "none", "important");
  menu.style.setProperty("max-height", String(placement.maxHeight) + "px", "important");
  menu.dataset.viewportPlacement = placement.side;
  return true;
}

export function DropdownMenuPlacement() {
  useEffect(() => {
    let frame = 0;
    // Keep a small registry of menus that are actually open. Ordinary page
    // scrolling should not query or scan the full document.
    const activeMenus = new Set<HTMLElement>();
    const refreshActiveMenus = () => {
      const appRoot = document.querySelector<HTMLElement>(".app-layout");
      for (const menu of activeMenus) {
        if (!menu.isConnected) activeMenus.delete(menu);
      }
      if (!appRoot) {
        activeMenus.clear();
        return;
      }
      document.body.querySelectorAll<HTMLElement>(MENU_SELECTOR).forEach((menu) => {
        const trigger = findTrigger(menu);
        const triggerOwnedByPortal = Boolean(
          trigger?.closest("[data-portal-menu-panel][data-portal-menu-app-owned=\\"true\\"]"),
        );
        const belongsToApp = appRoot.contains(menu) ||
          Boolean(trigger && (appRoot.contains(trigger) || triggerOwnedByPortal));
        if (belongsToApp && trigger && isVisible(menu)) activeMenus.add(menu);
        else activeMenus.delete(menu);
      });
    };
    const update = () => {
      frame = 0;
      if (document.body.classList.contains("tizibane-call-active")) {
        document.dispatchEvent(new Event("tizibane:close-portal-menus"));
      }
      const appRoot = document.querySelector<HTMLElement>(".app-layout");
      if (!appRoot) {
        document.body.querySelectorAll<HTMLElement>(".tz-menu-viewport-positioned").forEach(resetPlacement);
        activeMenus.clear();
        return;
      }
      for (const menu of activeMenus) {
        if (!placeMenu(menu, appRoot)) activeMenus.delete(menu);
      }
    };
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };
    const scheduleForActiveMenus = () => {
      if (activeMenus.size > 0) schedule();
    };

    const MENU_TRIGGER_SELECTOR = [
      "button[aria-haspopup]",
      "button[aria-expanded='true']",
      "[role='button'][aria-expanded='true']",
      "summary",
    ].join(",");

    const isMenuRelatedMutation = (mutation: MutationRecord): boolean => {
      const target = mutation.target instanceof Element
        ? mutation.target
        : mutation.target.parentElement;

      if (target && (
        target.matches(MENU_SELECTOR) ||
        target.closest(MENU_SELECTOR) ||
        target.matches(MENU_TRIGGER_SELECTOR) ||
        target.closest("details, .report-control, [data-dropdown-root], [data-menu-root], .person-more-actions")
      )) return true;

      if (mutation.type !== "childList") return false;

      return [...mutation.addedNodes].some((node) => {
        if (!(node instanceof Element)) return false;
        return node.matches(MENU_SELECTOR) ||
          node.querySelector(MENU_SELECTOR) !== null ||
          node.matches(MENU_TRIGGER_SELECTOR) ||
          node.querySelector(MENU_TRIGGER_SELECTOR) !== null;
      });
    };

    // Ignore unrelated app-wide class and content mutations. The previous
    // observer scheduled a full document menu scan for nearly every UI update.
    const observer = new MutationObserver((mutations) => {
      if (!mutations.some(isMenuRelatedMutation)) return;
      refreshActiveMenus();
      schedule();
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        "open", "hidden", "aria-expanded", "aria-hidden", "data-state", "data-open", "class",
      ],
    });

    document.addEventListener("scroll", scheduleForActiveMenus, true);
    window.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", scheduleForActiveMenus);
    refreshActiveMenus();
    schedule();

    return () => {
      observer.disconnect();
      document.removeEventListener("scroll", scheduleForActiveMenus, true);
      window.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", scheduleForActiveMenus);
      if (frame) window.cancelAnimationFrame(frame);
      document.body.querySelectorAll<HTMLElement>(".tz-menu-viewport-positioned").forEach(resetPlacement);
    };
  }, []);

  return null;
}
