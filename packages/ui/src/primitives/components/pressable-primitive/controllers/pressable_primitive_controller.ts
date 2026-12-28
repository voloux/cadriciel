import {
  AccessibilityMapper,
  BaseController,
  DevDiagnosticsController,
  UrlSanitizer,
  WebStyleNormalizer,
} from "@voloux/ui/core";

import { PressablePrimitiveModel } from "../models/pressable_primitive_model.js";

import type { CSSProperties } from "react";

import type { NativeAccessibilityProps } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { HitSlopInsets } from "../types/hit_slop_insets.js";
import type { PressablePrimitiveProps } from "../types/pressable_primitive_props.js";
import type { PressablePrimitiveState } from "../types/pressable_primitive_state.js";

export class PressablePrimitiveController extends BaseController<
  PressablePrimitiveState,
  PressablePrimitiveModel
> {
  static readonly LONG_PRESS_MS = PressablePrimitiveModel.LONG_PRESS_MS;
  /** An element without a box: its content takes part in the layout around it. */
  static readonly PASSIVE_STYLE = { display: "contents" } as const;

  #longPressTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    super(new PressablePrimitiveModel());
  }

  static isEffectivelyDisabled(
    disabled: boolean | undefined,
    ariaDisabled: boolean | undefined,
  ): boolean {
    return PressablePrimitiveModel.isEffectivelyDisabled(disabled, ariaDisabled);
  }

  static resolveRel(
    target: PressablePrimitiveProps["target"],
    rel: string | undefined,
  ): string | undefined {
    return PressablePrimitiveModel.resolveRel(target, rel);
  }

  static sanitizeHref(href: string | undefined): string | undefined {
    if (href === undefined) {
      return undefined;
    }
    const safe = UrlSanitizer.sanitizeHref(href);
    if (safe === undefined && href.trim().length > 0) {
      DevDiagnosticsController.warnBlockedUrl("PressablePrimitive", href);
    }
    return safe;
  }

  static isExternalHref(
    href: string | undefined,
    target: PressablePrimitiveProps["target"],
  ): boolean {
    return PressablePrimitiveModel.isExternalHref(
      PressablePrimitiveController.sanitizeHref(href),
      target,
    );
  }

  static shouldOpenNativeUrl(href: string | undefined): boolean {
    return PressablePrimitiveModel.shouldOpenNativeUrl(
      PressablePrimitiveController.sanitizeHref(href),
    );
  }

  static resolveWebStyle(
    style: PrimitiveStyle | undefined,
    isLink: boolean,
    isEffectivelyDisabled: boolean,
    suppressDefaultFocusRing: boolean | undefined,
  ): CSSProperties {
    return WebStyleNormalizer.normalize(
      PressablePrimitiveModel.resolveWebStyle(
        style,
        isLink,
        isEffectivelyDisabled,
        suppressDefaultFocusRing,
      ),
    );
  }

  /** How the runtime styles enlarge the area that responds to presses, if at all. */
  static resolveHitExpansion(
    expandHitTarget: PressablePrimitiveProps["expandHitTarget"],
    hitSlop: PressablePrimitiveProps["hitSlop"],
  ): "true" | "end" | undefined {
    if (expandHitTarget === "end") {
      return "end";
    }
    return expandHitTarget === true || hitSlop !== undefined ? "true" : undefined;
  }

  /**
   * The same area on React Native, as distances from the edges of a control of this size.
   * `undefined` when the control is large enough.
   */
  static resolveNativeHitSlop(input: {
    readonly expandHitTarget: true | "end";
    readonly size: { readonly width: number; readonly height: number };
    readonly targetSize: number;
    readonly direction: "ltr" | "rtl";
  }): HitSlopInsets | undefined {
    const { expandHitTarget, size, targetSize, direction } = input;
    const block = Math.max(0, Math.ceil((targetSize - size.height) / 2));
    const inline = Math.max(0, Math.ceil(targetSize - size.width));
    if (block === 0 && inline === 0) {
      return undefined;
    }
    const front = expandHitTarget === "end" ? 0 : Math.ceil(inline / 2);
    const back = expandHitTarget === "end" ? inline : front;
    return direction === "rtl"
      ? { top: block, right: front, bottom: block, left: back }
      : { top: block, right: back, bottom: block, left: front };
  }

  static resolveElectronStyle(style: PrimitiveStyle | undefined): PrimitiveStyle {
    return PressablePrimitiveModel.resolveElectronStyle(style);
  }

  static buildNativeAccessibility(input: {
    readonly role?: PressablePrimitiveProps["role"];
    readonly href?: PressablePrimitiveProps["href"];
    readonly ariaLabel?: PressablePrimitiveProps["ariaLabel"];
    readonly disabled?: PressablePrimitiveProps["disabled"];
    readonly ariaDisabled?: PressablePrimitiveProps["ariaDisabled"];
    readonly ariaBusy?: PressablePrimitiveProps["ariaBusy"];
    readonly ariaSelected?: PressablePrimitiveProps["ariaSelected"];
    readonly ariaPressed?: PressablePrimitiveProps["ariaPressed"];
    readonly ariaChecked?: PressablePrimitiveProps["ariaChecked"];
    readonly ariaExpanded?: PressablePrimitiveProps["ariaExpanded"];
  }): NativeAccessibilityProps {
    const isEffectivelyDisabled = PressablePrimitiveModel.isEffectivelyDisabled(
      input.disabled,
      input.ariaDisabled,
    );
    const resolvedSelected = input.ariaSelected ?? (input.ariaPressed === true ? true : undefined);
    return AccessibilityMapper.mapAriaToNativeAccessibility({
      role: input.role ?? (input.href !== undefined ? "link" : "button"),
      "aria-label": input.ariaLabel,
      "aria-disabled": isEffectivelyDisabled,
      "aria-busy": input.ariaBusy,
      "aria-selected": resolvedSelected,
      "aria-checked": input.ariaChecked,
      "aria-expanded": input.ariaExpanded,
    });
  }

  static async openNativeUrlSafely(
    url: string,
    openUrl: (targetUrl: string) => Promise<unknown>,
  ): Promise<void> {
    try {
      await openUrl(url);
    } catch {
      // Ignore invalid or unhandled URLs on native.
    }
  }

  startPress(onPressIn?: () => void, onLongPress?: () => void): void {
    this.model.setLongPressFired(false);
    this.model.setPressed(true);
    onPressIn?.();
    if (onLongPress !== undefined) {
      this.clearLongPressTimer();
      this.#longPressTimer = setTimeout(() => {
        this.model.setLongPressFired(true);
        onLongPress();
      }, PressablePrimitiveController.LONG_PRESS_MS);
    }
  }

  endPress(isEffectivelyDisabled: boolean, onPressOut?: () => void): void {
    this.clearLongPressTimer();
    this.model.setPressed(false);
    if (!isEffectivelyDisabled) {
      onPressOut?.();
    }
  }

  leavePress(
    isEffectivelyDisabled: boolean,
    onPressOut?: () => void,
    onHoverOut?: () => void,
  ): void {
    this.clearLongPressTimer();
    if (this.model.getState().isPressed) {
      this.model.setPressed(false);
      if (!isEffectivelyDisabled) {
        onPressOut?.();
      }
    }
    onHoverOut?.();
  }

  consumeLongPressFired(): boolean {
    if (this.model.getState().longPressFired) {
      this.model.setLongPressFired(false);
      return true;
    }
    return false;
  }

  clearLongPressTimer(): void {
    if (this.#longPressTimer !== null) {
      clearTimeout(this.#longPressTimer);
      this.#longPressTimer = null;
    }
  }

  setKeyboardFocus(hasKeyboardFocus: boolean, isDisabled: boolean): void {
    this.model.setKeyboardFocus(hasKeyboardFocus, isDisabled);
  }

  protected override onUnmount(): void {
    this.clearLongPressTimer();
  }
}
