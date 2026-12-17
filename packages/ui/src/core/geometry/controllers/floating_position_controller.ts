import type { BoundingRect } from "../types/bounding_rect.js";
import type { FloatingPlacement } from "../types/floating_placement.js";
import type { FloatingPositionOptions } from "../types/floating_position_options.js";
import type { FloatingPositionResult } from "../types/floating_position_result.js";

export class FloatingPositionController {
  static computeFloatingPosition(options: FloatingPositionOptions): FloatingPositionResult {
    const initialPlacement = options.placement ?? "bottom";
    const direction = options.direction ?? "ltr";
    const offset = options.offset ?? 8;
    const padding = options.padding ?? 8;
    const enableFlip = options.flip ?? true;
    const enableShift = options.shift ?? true;
    const arrowPadding = options.arrowPadding ?? 8;

    const parsed = FloatingPositionController.#splitPlacement(initialPlacement, direction);
    let activeSide = parsed.side;
    const alignment = parsed.alignment;
    let coords = FloatingPositionController.#coordsForPlacement(
      options.anchor,
      options.floating,
      activeSide,
      alignment,
      offset,
      direction,
    );
    let flipped = false;

    if (enableFlip) {
      const overflows = FloatingPositionController.#overflowsSide(
        activeSide,
        coords,
        options.floating,
        options.viewport,
        padding,
      );

      if (overflows) {
        const candidateSide = FloatingPositionController.#oppositeSide(activeSide);
        const preferredSpace = FloatingPositionController.#availableSpaceForSide(
          activeSide,
          options.anchor,
          options.viewport,
          padding,
          offset,
        );
        const oppositeSpace = FloatingPositionController.#availableSpaceForSide(
          candidateSide,
          options.anchor,
          options.viewport,
          padding,
          offset,
        );

        if (oppositeSpace > preferredSpace) {
          activeSide = candidateSide;
          coords = FloatingPositionController.#coordsForPlacement(
            options.anchor,
            options.floating,
            activeSide,
            alignment,
            offset,
            direction,
          );
          flipped = true;
        }

        // Cross-axis fallback when explicitly opted in and both primary sides overflow.
        if (
          options.crossAxisFlip === true &&
          FloatingPositionController.#overflowsSide(
            activeSide,
            coords,
            options.floating,
            options.viewport,
            padding,
          )
        ) {
          const orthogonalSides: ReadonlyArray<"top" | "bottom" | "left" | "right"> =
            activeSide === "top" || activeSide === "bottom" ? ["right", "left"] : ["bottom", "top"];
          let bestOrthoSide: "top" | "bottom" | "left" | "right" | undefined;
          let bestOrthoSpace = Math.max(preferredSpace, oppositeSpace);
          for (const ortho of orthogonalSides) {
            const space = FloatingPositionController.#availableSpaceForSide(
              ortho,
              options.anchor,
              options.viewport,
              padding,
              offset,
            );
            const needed =
              ortho === "top" || ortho === "bottom"
                ? options.floating.height
                : options.floating.width;
            if (space >= needed && space > bestOrthoSpace) {
              bestOrthoSpace = space;
              bestOrthoSide = ortho;
            }
          }
          if (bestOrthoSide !== undefined) {
            activeSide = bestOrthoSide;
            coords = FloatingPositionController.#coordsForPlacement(
              options.anchor,
              options.floating,
              activeSide,
              alignment,
              offset,
              direction,
            );
            flipped = true;
          }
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

    const availableWidth = Math.max(
      0,
      Math.round(
        isVertical
          ? options.viewport.width - padding * 2
          : FloatingPositionController.#availableSpaceForSide(
              activeSide,
              options.anchor,
              options.viewport,
              padding,
              offset,
            ),
      ),
    );
    const availableHeight = Math.max(
      0,
      Math.round(
        isVertical
          ? FloatingPositionController.#availableSpaceForSide(
              activeSide,
              options.anchor,
              options.viewport,
              padding,
              offset,
            )
          : options.viewport.height - padding * 2,
      ),
    );
    const transformOrigin = FloatingPositionController.#computeTransformOrigin(
      activeSide,
      alignment,
      direction,
      arrowX,
      arrowY,
    );

    return {
      x,
      y,
      placement: FloatingPositionController.#buildPlacement(activeSide, alignment),
      side: activeSide,
      align: alignment,
      flipped,
      shifted,
      arrowX,
      arrowY,
      availableWidth,
      availableHeight,
      anchorWidth: Math.max(0, Math.round(options.anchor.width)),
      transformOrigin,
    };
  }

  static #overflowsSide(
    side: "top" | "bottom" | "left" | "right",
    coords: { readonly x: number; readonly y: number },
    floating: { readonly width: number; readonly height: number },
    viewport: { readonly width: number; readonly height: number },
    padding: number,
  ): boolean {
    switch (side) {
      case "top": {
        return coords.y < padding;
      }
      case "bottom": {
        return coords.y + floating.height > viewport.height - padding;
      }
      case "left": {
        return coords.x < padding;
      }
      case "right": {
        return coords.x + floating.width > viewport.width - padding;
      }
    }
  }

  static #splitPlacement(
    placement: FloatingPlacement,
    direction: "ltr" | "rtl",
  ): {
    readonly side: "top" | "bottom" | "left" | "right";
    readonly alignment: "center" | "start" | "end";
  } {
    const parts = placement.split("-");
    const sidePart = parts[0];
    const alignPart = parts[1];
    let side: "top" | "bottom" | "left" | "right" = "top";
    if (sidePart === "bottom" || sidePart === "left" || sidePart === "right") {
      side = sidePart;
    } else if (sidePart === "start") {
      side = direction === "rtl" ? "right" : "left";
    } else if (sidePart === "end") {
      side = direction === "rtl" ? "left" : "right";
    }
    const alignment: "center" | "start" | "end" =
      alignPart === "start" || alignPart === "end" ? alignPart : "center";
    return { side, alignment };
  }

  static #buildPlacement(
    side: "top" | "bottom" | "left" | "right",
    alignment: "center" | "start" | "end",
  ): FloatingPlacement {
    if (alignment === "center") {
      return side;
    }
    return `${side}-${alignment}`;
  }

  static #oppositeSide(
    side: "top" | "bottom" | "left" | "right",
  ): "top" | "bottom" | "left" | "right" {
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

  static #coordsForPlacement(
    anchor: BoundingRect,
    floating: { readonly width: number; readonly height: number },
    side: "top" | "bottom" | "left" | "right",
    alignment: "center" | "start" | "end",
    offset: number,
    direction: "ltr" | "rtl",
  ): { readonly x: number; readonly y: number } {
    const isVertical = side === "top" || side === "bottom";
    if (isVertical) {
      const y =
        side === "top" ? anchor.y - floating.height - offset : anchor.y + anchor.height + offset;
      let x = anchor.x + (anchor.width - floating.width) / 2;
      const alignStart = direction === "rtl" ? alignment === "end" : alignment === "start";
      const alignEnd = direction === "rtl" ? alignment === "start" : alignment === "end";
      if (alignStart) {
        x = anchor.x;
      } else if (alignEnd) {
        x = anchor.x + anchor.width - floating.width;
      }
      return { x, y };
    }

    const x =
      side === "left" ? anchor.x - floating.width - offset : anchor.x + anchor.width + offset;
    let y = anchor.y + (anchor.height - floating.height) / 2;
    if (alignment === "start") {
      y = anchor.y;
    } else if (alignment === "end") {
      y = anchor.y + anchor.height - floating.height;
    }
    return { x, y };
  }

  static #availableSpaceForSide(
    side: "top" | "bottom" | "left" | "right",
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

  static #computeTransformOrigin(
    side: "top" | "bottom" | "left" | "right",
    alignment: "center" | "start" | "end",
    direction: "ltr" | "rtl",
    arrowX: number | null,
    arrowY: number | null,
  ): string {
    if (side === "top" || side === "bottom") {
      const verticalOrigin = side === "top" ? "bottom" : "top";
      if (arrowX !== null && Number.isFinite(arrowX)) {
        return `${Math.round(arrowX)}px ${verticalOrigin}`;
      }
      let horizontalOrigin = "center";
      if (alignment === "start") {
        horizontalOrigin = direction === "rtl" ? "right" : "left";
      } else if (alignment === "end") {
        horizontalOrigin = direction === "rtl" ? "left" : "right";
      }
      return `${horizontalOrigin} ${verticalOrigin}`;
    }
    const horizontalOrigin = side === "left" ? "right" : "left";
    if (arrowY !== null && Number.isFinite(arrowY)) {
      return `${horizontalOrigin} ${Math.round(arrowY)}px`;
    }
    let verticalOrigin = "center";
    if (alignment === "start") {
      verticalOrigin = "top";
    } else if (alignment === "end") {
      verticalOrigin = "bottom";
    }
    return `${horizontalOrigin} ${verticalOrigin}`;
  }

  computeFloatingPosition(options: FloatingPositionOptions): FloatingPositionResult {
    return FloatingPositionController.computeFloatingPosition(options);
  }
}
