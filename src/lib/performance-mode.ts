export type PerformanceMode = "full" | "lite";

export function readPerformanceMode(storage: Pick<Storage, "getItem">): PerformanceMode {
  try {
    return storage.getItem("tizibane-performance") === "lite" ? "lite" : "full";
  } catch {
    return "full";
  }
}

export function togglePerformanceMode(
  root: Pick<HTMLElement, "dataset">,
  storage: Pick<Storage, "setItem">,
  current: PerformanceMode,
): PerformanceMode {
  const next: PerformanceMode = current === "lite" ? "full" : "lite";
  root.dataset.performance = next;
  try {
    storage.setItem("tizibane-performance", next);
  } catch {
    // Keep the in-memory selection even when browser storage is unavailable.
  }
  return next;
}
