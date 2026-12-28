import { BaseModel, WebStyleNormalizer } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { PressablePrimitiveState } from "../types/pressable_primitive_state.js";

export class PressablePrimitiveModel extends BaseModel<PressablePrimitiveState> {
  static readonly LONG_PRESS_MS = 500;
  static readonly MAX_UNITLESS_LINE_HEIGHT = 4;

  constructor() {
    super({ isPressed: false, longPressFired: false, hasKeyboardFocus: false });
  }

  static isEffectivelyDisabled(
    disabled: boolean | undefined,
    ariaDisabled: boolean | undefined,
  ): boolean {
    return disabled === true || ariaDisabled === true;
  }

  static resolveRel(
    target: "_self" | "_blank" | "_parent" | "_top" | undefined,
    rel: string | undefined,
  ): string | undefined {
    return target === "_blank" && rel === undefined ? "noopener noreferrer" : rel;
  }

  static isExternalHref(
    href: string | undefined,
    target: "_self" | "_blank" | "_parent" | "_top" | undefined,
  ): boolean {
    return href !== undefined && href.length > 0 && target === "_blank";
  }

  static shouldOpenNativeUrl(href: string | undefined): boolean {
    return href !== undefined && href.length > 0 && !href.startsWith("#");
  }

  static resolveWebStyle(
    style: PrimitiveStyle | undefined,
    isLink: boolean,
    isEffectivelyDisabled: boolean,
    suppressDefaultFocusRing: boolean | undefined,
  ): Record<string, unknown> {
    const base: Record<string, unknown> = isLink
      ? { cursor: isEffectivelyDisabled ? "not-allowed" : "pointer", userSelect: "none" }
      : {
          font: "inherit",
          color: "inherit",
          appearance: "none",
          margin: 0,
          padding: 0,
          border: "none",
          background: "none",
          textAlign: "inherit",
          letterSpacing: "inherit",
          cursor: isEffectivelyDisabled ? "not-allowed" : "pointer",
          userSelect: "none",
        };
    if (suppressDefaultFocusRing === true) {
      base.outline = "none";
    }
    if (style !== undefined) {
      const merged = WebStyleNormalizer.layer(base, style);
      if (
        typeof style.lineHeight === "number" &&
        style.lineHeight > PressablePrimitiveModel.MAX_UNITLESS_LINE_HEIGHT
      ) {
        merged.lineHeight = `${String(style.lineHeight)}px`;
      }
      return merged;
    }
    return base;
  }

  static resolveElectronStyle(style: PrimitiveStyle | undefined): PrimitiveStyle {
    if (style === undefined) {
      return { WebkitAppRegion: "no-drag" };
    }
    if (style.WebkitAppRegion !== undefined) {
      return style;
    }
    return { ...style, WebkitAppRegion: "no-drag" };
  }

  setPressed(isPressed: boolean): void {
    this.syncStateSilent((prev) => (prev.isPressed === isPressed ? prev : { ...prev, isPressed }));
  }

  setLongPressFired(longPressFired: boolean): void {
    this.syncStateSilent((prev) =>
      prev.longPressFired === longPressFired ? prev : { ...prev, longPressFired },
    );
  }

  /** Draws the control again only while it is disabled, because nothing else depends on this. */
  setKeyboardFocus(hasKeyboardFocus: boolean, isDisabled: boolean): void {
    if (isDisabled) {
      this.updateState((prev) => ({ ...prev, hasKeyboardFocus }));
    } else {
      this.syncStateSilent((prev) => ({ ...prev, hasKeyboardFocus }));
    }
  }
}
