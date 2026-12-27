import { BoxStyleResolver } from "./box_style_resolver.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { PanelSizeInput } from "../types/panel_size_input.js";
import type { PanelStyles } from "../types/panel_styles.js";

/**
 * Splits the style that an app gives a dialog. The dialog places a frame in the window, and the
 * painted panel fills it. The width therefore belongs to the frame: on the panel alone, a smaller
 * one would stand at the side of the frame, and a larger one would leave the window.
 */
export class PanelSizeStyleResolver {
  /** For the box around the frame, which is as large as the window. */
  static readonly WINDOW: PrimitiveStyle = {
    display: "flex",
    flexDirection: "row",
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
  };
  /** For the frame and the boxes between it and the panel: each gets lower with the window. */
  static readonly FRAME: PrimitiveStyle = {
    display: "flex",
    flexDirection: "column",
    flexShrink: 1,
    minHeight: 0,
    width: "100%",
    outline: "none",
  };

  static readonly #PLACE = /^(?:width|minWidth|maxWidth|alignSelf|margin.*)$/u;
  static readonly #HEIGHT = /^(?:height|minHeight|maxHeight)$/u;
  /** Lengths that `min()` takes. Keywords such as `none` are none, and `100%` needs no limit. */
  static readonly #LENGTH = /^(?:(?:\d*\.)?\d+[a-z]+|(?:calc|min|max|clamp)\(.+\))$/iu;

  static split({ style = {}, own, isFrameHigh = false }: PanelSizeInput): PanelStyles {
    const entries = Object.entries(style).filter(([, value]) => value !== undefined);
    const place: PrimitiveStyle = Object.fromEntries(
      entries.filter(([key]) => PanelSizeStyleResolver.#PLACE.test(key)),
    );
    const height: PrimitiveStyle = Object.fromEntries(
      entries.filter(([key]) => PanelSizeStyleResolver.#HEIGHT.test(key)),
    );
    const rest: PrimitiveStyle = Object.fromEntries(
      entries.filter(
        ([key]) =>
          !PanelSizeStyleResolver.#PLACE.test(key) && !PanelSizeStyleResolver.#HEIGHT.test(key),
      ),
    );
    const frame = PanelSizeStyleResolver.#resolvePlace(place, own);
    const heights = PanelSizeStyleResolver.#resolveHeights(height, own);
    return isFrameHigh
      ? { frame: { ...frame, ...heights }, panel: rest }
      : { frame, panel: { ...heights, ...rest } };
  }

  static #resolvePlace(given: PrimitiveStyle, own: PanelSizeInput["own"]): PrimitiveStyle {
    const { minWidth, ...place } = given;
    // A width counts more than the one that the dialog has by itself, but not more than the window.
    const isWidened = given.width !== undefined && typeof own.maxWidth === "number";
    const { width = own.width, maxWidth = isWidened ? "100%" : own.maxWidth } = given;
    const least =
      minWidth === undefined ? {} : { minWidth: PanelSizeStyleResolver.#limit(minWidth, "100%") };
    if (typeof width === "number" && typeof maxWidth === "number") {
      return { ...place, ...least, width: Math.min(width, maxWidth), maxWidth: "100%" };
    }
    return width === "100%"
      ? { ...place, ...least, ...BoxStyleResolver.resolveFullWidth(given), maxWidth }
      : { ...place, ...least, width, maxWidth: PanelSizeStyleResolver.#limit(maxWidth, "100%") };
  }

  static #resolveHeights(given: PrimitiveStyle, own: PanelSizeInput["own"]): PrimitiveStyle {
    const { height = own.height, minHeight, maxHeight } = given;
    return {
      ...(height === undefined ? {} : { height }),
      ...(minHeight === undefined
        ? {}
        : { minHeight: PanelSizeStyleResolver.#limit(minHeight, own.maxHeight) }),
      maxHeight:
        maxHeight === undefined
          ? own.maxHeight
          : PanelSizeStyleResolver.#limit(maxHeight, own.maxHeight),
    };
  }

  /** `length`, or `room` where there is less of it. */
  static #limit(
    length: number | string | undefined,
    room: number | string | undefined,
  ): number | string | undefined {
    const given = typeof length === "number" ? `${String(length)}px` : length;
    const limit = typeof room === "number" ? `${String(room)}px` : room;
    if (given === undefined || limit === undefined || given === limit) {
      return length;
    }
    if (given === "none") {
      return room;
    }
    return PanelSizeStyleResolver.#LENGTH.test(given) ? `min(${given}, ${limit})` : length;
  }
}
