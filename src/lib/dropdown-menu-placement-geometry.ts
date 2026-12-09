export type MenuRect = {
  top: number;
  right: number;
  bottom: number;
  left: number;
  width: number;
};

export type VisualViewportBounds = {
  offsetLeft: number;
  offsetTop: number;
  width: number;
  height: number;
};

export type ViewportMenuPlacementInput = {
  trigger: MenuRect;
  naturalWidth: number;
  naturalHeight: number;
  viewport: VisualViewportBounds;
  alignment?: "end" | "center";
  minWidth?: number;
  maxWidth?: number;
};

export type ViewportMenuPlacement = {
  left: number;
  top: number;
  width: number;
  maxWidth: number;
  maxHeight: number;
  side: "top" | "bottom";
};

const EDGE_GAP = 8;
const VIEWPORT_GAP = 10;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/**
 * Calculate fixed-position coordinates in layout-viewport CSS pixels while
 * fitting the menu inside the currently visible visual viewport.
 */
export function calculateViewportMenuPlacement(
  input: ViewportMenuPlacementInput,
): ViewportMenuPlacement {
  const { trigger, viewport } = input;
  const availableWidth = Math.max(1, viewport.width - VIEWPORT_GAP * 2);
  const maxWidth = Math.max(1, Math.min(input.maxWidth ?? 260, availableWidth));
  const minWidth = Math.max(1, Math.min(input.minWidth ?? 190, maxWidth));
  const width = Math.min(Math.max(input.naturalWidth, minWidth), maxWidth);

  const triggerTop = trigger.top - viewport.offsetTop;
  const triggerBottom = trigger.bottom - viewport.offsetTop;
  const availableAbove = Math.max(0, triggerTop - EDGE_GAP - VIEWPORT_GAP);
  const availableBelow = Math.max(0, viewport.height - triggerBottom - EDGE_GAP - VIEWPORT_GAP);
  const side = input.naturalHeight > availableBelow && availableAbove > availableBelow
    ? "top"
    : "bottom";

  const viewportMaxHeight = Math.max(1, viewport.height - VIEWPORT_GAP * 2);
  const availableOnChosenSide = side === "top" ? availableAbove : availableBelow;
  const maxHeight = Math.min(
    Math.max(1, input.naturalHeight),
    availableOnChosenSide > 0 ? Math.min(availableOnChosenSide, viewportMaxHeight) : viewportMaxHeight,
  );

  const preferredTop = side === "top"
    ? triggerTop - maxHeight - EDGE_GAP
    : triggerBottom + EDGE_GAP;
  const topInVisualViewport = clamp(
    preferredTop,
    VIEWPORT_GAP,
    viewport.height - VIEWPORT_GAP - maxHeight,
  );

  const triggerLeft = trigger.left - viewport.offsetLeft;
  const triggerRight = trigger.right - viewport.offsetLeft;
  const preferredLeft = input.alignment === "center"
    ? triggerLeft + trigger.width / 2 - width / 2
    : triggerRight - width;
  const leftInVisualViewport = clamp(
    preferredLeft,
    VIEWPORT_GAP,
    viewport.width - VIEWPORT_GAP - width,
  );

  return {
    left: viewport.offsetLeft + leftInVisualViewport,
    top: viewport.offsetTop + topInVisualViewport,
    width,
    maxWidth,
    maxHeight,
    side,
  };
}
