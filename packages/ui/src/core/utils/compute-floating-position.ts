import type { BoundingRect } from "../types/bounding-rect.js";
import type { FloatingPlacement } from "../types/floating-placement.js";
import type { FloatingPositionResult } from "../types/floating-position-result.js";

type Side = "top" | "bottom" | "left" | "right";
type Alignment = "center" | "start" | "end";

function splitPlacement(placement: FloatingPlacement): {
  readonly side: Side;
  readonly alignment: Alignment;
} {
  const parts = placement.split("-");
  const sidePart = parts[0];
  const alignPart = parts[1];
  const side: Side =
    sidePart === "bottom" || sidePart === "left" || sidePart === "right" ? sidePart : "top";
  const alignment: Alignment = alignPart === "start" || alignPart === "end" ? alignPart : "center";
  return { side, alignment };
}

function buildPlacement(side: Side, alignment: Alignment): FloatingPlacement {
  if (alignment === "center") {
    return side;
  }
  return `${side}-${alignment}`;
}

function oppositeSide(side: Side): Side {
  switch (side) {
    case "top": {
      return "bottom";
    }
    case "bottom": {
      return "top";
    }
    case "left": {
      return "right";
    }
    case "right": {
      return "left";
    }
  }
}

function coordsForPlacement(
  anchor: BoundingRect,
  floating: { readonly width: number; readonly height: number },
  side: Side,
  alignment: Alignment,
  offset: number,
): { readonly x: number; readonly y: number } {
  const isVertical = side === "top" || side === "bottom";
  if (isVertical) {
    const y =
      side === "top" ? anchor.y - floating.height - offset : anchor.y + anchor.height + offset;
    let x = anchor.x + (anchor.width - floating.width) / 2;
    if (alignment === "start") {
      x = anchor.x;
    } else if (alignment === "end") {
      x = anchor.x + anchor.width - floating.width;
    }
    return { x, y };
  }

  const x = side === "left" ? anchor.x - floating.width - offset : anchor.x + anchor.width + offset;
  let y = anchor.y + (anchor.height - floating.height) / 2;
  if (alignment === "start") {
    y = anchor.y;
  } else if (alignment === "end") {
    y = anchor.y + anchor.height - floating.height;
  }
  return { x, y };
}

function availableSpaceForSide(
  side: Side,
  anchor: BoundingRect,
  viewport: { readonly width: number; readonly height: number },
  padding: number,
  offset: number,
): number {
  switch (side) {
    case "top": {
      return anchor.y - padding - offset;
    }
    case "bottom": {
      return viewport.height - padding - (anchor.y + anchor.height) - offset;
    }
    case "left": {
      return anchor.x - padding - offset;
    }
    case "right": {
      return viewport.width - padding - (anchor.x + anchor.width) - offset;
    }
  }
}

export function computeFloatingPosition(options: {
  readonly anchor: BoundingRect;
  readonly floating: { readonly width: number; readonly height: number };
  readonly viewport: { readonly width: number; readonly height: number };
  readonly placement?: FloatingPlacement | undefined;
  readonly offset?: number | undefined;
  readonly padding?: number | undefined;
  readonly flip?: boolean | undefined;
  readonly shift?: boolean | undefined;
  readonly arrowPadding?: number | undefined;
}): FloatingPositionResult {
  const initialPlacement = options.placement ?? "bottom";
  const offset = options.offset ?? 8;
  const padding = options.padding ?? 8;
  const enableFlip = options.flip ?? true;
  const enableShift = options.shift ?? true;
  const arrowPadding = options.arrowPadding ?? 8;

  const parsed = splitPlacement(initialPlacement);
  let activeSide = parsed.side;
  const alignment = parsed.alignment;
  let coords = coordsForPlacement(options.anchor, options.floating, activeSide, alignment, offset);
  let flipped = false;

  if (enableFlip) {
    const overflowsTop = activeSide === "top" && coords.y < padding;
    const overflowsBottom =
      activeSide === "bottom" &&
      coords.y + options.floating.height > options.viewport.height - padding;
    const overflowsLeft = activeSide === "left" && coords.x < padding;
    const overflowsRight =
      activeSide === "right" &&
      coords.x + options.floating.width > options.viewport.width - padding;

    if (overflowsTop || overflowsBottom || overflowsLeft || overflowsRight) {
      const candidateSide = oppositeSide(activeSide);
      const preferredSpace = availableSpaceForSide(
        activeSide,
        options.anchor,
        options.viewport,
        padding,
        offset,
      );
      const oppositeSpace = availableSpaceForSide(
        candidateSide,
        options.anchor,
        options.viewport,
        padding,
        offset,
      );

      if (oppositeSpace > preferredSpace) {
        const candidateCoords = coordsForPlacement(
          options.anchor,
          options.floating,
          candidateSide,
          alignment,
          offset,
        );
        activeSide = candidateSide;
        coords = candidateCoords;
        flipped = true;
      }
    }
  }

  let x = coords.x;
  let y = coords.y;
  let shifted = false;

  if (enableShift) {
    const minX = padding;
    const maxX = Math.max(minX, options.viewport.width - options.floating.width - padding);
    const minY = padding;
    const maxY = Math.max(minY, options.viewport.height - options.floating.height - padding);

    const clampedX = Math.max(minX, Math.min(maxX, x));
    const clampedY = Math.max(minY, Math.min(maxY, y));

    if (clampedX !== x || clampedY !== y) {
      shifted = true;
    }
    x = clampedX;
    y = clampedY;
  }

  const isVertical = activeSide === "top" || activeSide === "bottom";
  const anchorCenterX = options.anchor.x + options.anchor.width / 2;
  const anchorCenterY = options.anchor.y + options.anchor.height / 2;

  const arrowX = isVertical
    ? Math.max(arrowPadding, Math.min(options.floating.width - arrowPadding, anchorCenterX - x))
    : null;

  const arrowY = !isVertical
    ? Math.max(arrowPadding, Math.min(options.floating.height - arrowPadding, anchorCenterY - y))
    : null;

  return {
    x,
    y,
    placement: buildPlacement(activeSide, alignment),
    flipped,
    shifted,
    arrowX,
    arrowY,
  };
}
