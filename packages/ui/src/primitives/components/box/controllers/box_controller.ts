import { AccessibilityMapper, BaseController, WebStyleNormalizer } from "@voloux/ui/core";

import { BoxModel } from "../models/box_model.js";

import type { CSSProperties } from "react";

import type { NativeAccessibilityProps } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { BoxPointerEvent } from "../types/box_pointer_event.js";
import type { BoxProps } from "../types/box_props.js";
import type { BoxState } from "../types/box_state.js";

export class BoxController extends BaseController<BoxState, BoxModel> {
  constructor(initial?: Partial<BoxState>) {
    super(new BoxModel(initial));
  }

  static resolveWebStyle(rawStyle: PrimitiveStyle | undefined): CSSProperties | undefined {
    const resolved = BoxModel.resolveWebStyle(rawStyle);
    return resolved !== undefined ? WebStyleNormalizer.normalize(resolved) : undefined;
  }

  static mergeDesktopDragRegion(
    style: PrimitiveStyle | undefined,
    desktopDragRegion: "drag" | "no-drag" | undefined,
  ): PrimitiveStyle | undefined {
    return BoxModel.mergeDesktopDragRegion(style, desktopDragRegion);
  }

  static resolveLiveRegion(
    ariaLive: BoxProps["ariaLive"],
  ): "none" | "polite" | "assertive" | undefined {
    return BoxModel.resolveLiveRegion(ariaLive);
  }

  static createNativePointerEvent(pageX: number, pageY: number): BoxPointerEvent {
    return BoxModel.createNativePointerEvent(pageX, pageY);
  }

  static buildNativeAccessibility(input: {
    readonly role?: BoxProps["role"];
    readonly ariaLabel?: BoxProps["ariaLabel"];
    readonly ariaDisabled?: BoxProps["ariaDisabled"];
    readonly ariaSelected?: BoxProps["ariaSelected"];
    readonly ariaPressed?: BoxProps["ariaPressed"];
    readonly ariaChecked?: BoxProps["ariaChecked"];
    readonly ariaBusy?: BoxProps["ariaBusy"];
    readonly ariaExpanded?: BoxProps["ariaExpanded"];
    readonly ariaValueMin?: BoxProps["ariaValueMin"];
    readonly ariaValueMax?: BoxProps["ariaValueMax"];
    readonly ariaValueNow?: BoxProps["ariaValueNow"];
    readonly ariaValueText?: BoxProps["ariaValueText"];
  }): NativeAccessibilityProps {
    return AccessibilityMapper.mapAriaToNativeAccessibility({
      role: input.role,
      "aria-label": input.ariaLabel,
      "aria-disabled": input.ariaDisabled,
      "aria-selected": input.ariaSelected ?? input.ariaPressed,
      "aria-checked": input.ariaChecked,
      "aria-busy": input.ariaBusy,
      "aria-expanded": input.ariaExpanded,
      "aria-valuemin": input.ariaValueMin,
      "aria-valuemax": input.ariaValueMax,
      "aria-valuenow": input.ariaValueNow,
      "aria-valuetext": input.ariaValueText,
    });
  }

  sync(tag: BoxProps["as"], desktopDragRegion: BoxProps["desktopDragRegion"]): void {
    this.model.sync(tag, desktopDragRegion);
  }
}
