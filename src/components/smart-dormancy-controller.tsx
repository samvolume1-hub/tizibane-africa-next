"use client";

import { useEffect } from "react";

const SECTION_SELECTOR = ".app-layout .app-content section, .app-layout .app-content [data-tizibane-dormancy-scope]";
const ESSENTIAL_SELECTOR = [
  "[data-tizibane-activity-essential]",
  ".messages-workspace",
  ".messages-chat-pane",
  "audio",
  "video",
  "iframe",
  "[role='dialog']",
].join(",");

type ActivityState = "active" | "dormant";

export function SmartDormancyController() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;

    const observed = new Set<HTMLElement>();
    const visible = new WeakMap<HTMLElement, boolean>();
    const activeState = new WeakMap<HTMLElement, ActivityState>();
    const resizeObserver = "ResizeObserver" in window
      ? new ResizeObserver((entries) => {
          entries.forEach(({ target, contentRect }) => {
            const section = target as HTMLElement;
            if (activeState.get(section) !== "active" || contentRect.height <= 0) return;
            section.style.setProperty("--tizibane-intrinsic-size", Math.ceil(contentRect.height) + "px");
          });
        })
      : null;

    const isEssential = (section: HTMLElement) =>
      Boolean(section.matches(ESSENTIAL_SELECTOR) || section.querySelector(ESSENTIAL_SELECTOR)) ||
      Boolean(section.closest("[data-tizibane-dormancy-ignore]"));

    const canUseContentVisibility = (section: HTMLElement) =>
      !document.body.classList.contains("tizibane-call-active") &&
      !isEssential(section) && !section.querySelector("form, input, textarea, select, [contenteditable='true']");

    const setActivity = (section: HTMLElement, state: ActivityState) => {
      if (activeState.get(section) === state) return;
      activeState.set(section, state);
      section.dataset.tizibaneActivity = state;

      if (state === "active" && section.tagName === "SECTION" && canUseContentVisibility(section)) {
        const height = Math.max(1, Math.ceil(section.getBoundingClientRect().height));
        section.style.setProperty("--tizibane-intrinsic-size", height + "px");
        section.dataset.tizibaneContentReady = "true";
        resizeObserver?.observe(section);
      }

      section.dispatchEvent(new CustomEvent(
        state === "active" ? "tizibane:section-active" : "tizibane:section-dormant",
        { bubbles: true, detail: { state, sectionId: section.id || null } },
      ));
    };

    const updateActivity = (section: HTMLElement) => {
      if (document.body.classList.contains("tizibane-call-active")) {
        setActivity(section, "active");
        return;
      }
      const focused = !document.hidden && section.contains(document.activeElement);
      const isVisible = Boolean(visible.get(section)) && !document.hidden;
      setActivity(section, focused || isVisible ? "active" : "dormant");
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const section = entry.target as HTMLElement;
        visible.set(section, entry.isIntersecting && entry.intersectionRatio > 0);
        updateActivity(section);
      });
    }, { root: null, rootMargin: "0px", threshold: 0 });

    const observeSection = (section: HTMLElement) => {
      if (observed.has(section) || isEssential(section)) return;
      observed.add(section);
      visible.set(section, false);
      section.dataset.tizibaneActivity = "dormant";
      observer.observe(section);
    };

    const collectSections = (node: Node): HTMLElement[] => {
      if (!(node instanceof Element)) return [];
      const matches = node.matches(SECTION_SELECTOR) ? [node as HTMLElement] : [];
      return [...matches, ...Array.from(node.querySelectorAll<HTMLElement>(SECTION_SELECTOR))];
    };

    const scan = (root: ParentNode = document) => {
      root.querySelectorAll<HTMLElement>(SECTION_SELECTOR).forEach(observeSection);
    };

    const unobserveRemoved = (node: Node) => {
      collectSections(node).forEach((section) => {
        if (!observed.delete(section)) return;
        observer.unobserve(section);
        resizeObserver?.unobserve(section);
        delete section.dataset.tizibaneActivity;
        delete section.dataset.tizibaneContentReady;
        section.style.removeProperty("--tizibane-intrinsic-size");
      });
    };

    const handleFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const section = target.closest<HTMLElement>(SECTION_SELECTOR);
      if (section && observed.has(section)) setActivity(section, "active");
      const scope = target.closest<HTMLElement>("[data-tizibane-dormancy-scope]");
      if (scope && observed.has(scope)) setActivity(scope, "active");
    };

    const handleFocusOut = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const section = target.closest<HTMLElement>(SECTION_SELECTOR);
      if (section && observed.has(section)) requestAnimationFrame(() => updateActivity(section));
      const scope = target.closest<HTMLElement>("[data-tizibane-dormancy-scope]");
      if (scope && observed.has(scope)) requestAnimationFrame(() => updateActivity(scope));
    };

    const handleVisibilityChange = () => observed.forEach(updateActivity);

    scan();
    const mutations = new MutationObserver((records) => {
      records.forEach((record) => {
        record.removedNodes.forEach(unobserveRemoved);
        record.addedNodes.forEach((node) => collectSections(node).forEach(observeSection));
      });
    });
    const bodyClassObserver = new MutationObserver(() => observed.forEach(updateActivity));
    mutations.observe(document.body, { childList: true, subtree: true });
    bodyClassObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("focusout", handleFocusOut);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      mutations.disconnect();
      bodyClassObserver.disconnect();
      observer.disconnect();
      resizeObserver?.disconnect();
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("focusout", handleFocusOut);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      observed.forEach((section) => {
        delete section.dataset.tizibaneActivity;
        delete section.dataset.tizibaneContentReady;
        section.style.removeProperty("--tizibane-intrinsic-size");
      });
    };
  }, []);

  return null;
}
