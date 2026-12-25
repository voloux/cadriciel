import { BaseController, RovingFocusController } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";
import { ColorSpaceController } from "@voloux/ui/tokens";

import { DomInteractionController } from "../../../shared/index.js";
import { ColorPickerModel } from "../models/color_picker_model.js";
import { hsvToHex } from "../utils/hsv_to_hex.js";
import { isSwatchRovingKey } from "../utils/is_swatch_roving_key.js";
import { isValidHexColor } from "../utils/is_valid_hex_color.js";

import type { OklchColor } from "@voloux/ui/tokens";

import type { ColorChannelKeyEvent } from "../types/color_channel_key_event.js";
import type { ColorDragChannel } from "../types/color_drag_channel.js";
import type { ColorFocusableControl } from "../types/color_focusable_control.js";
import type { ColorPickerState } from "../types/color_picker_state.js";
import type { ColorPickerSyncOptions } from "../types/color_picker_sync_options.js";
import type { ColorPointerEvent } from "../types/color_pointer_event.js";

export class ColorPickerController extends BaseController<ColorPickerState, ColorPickerModel> {
  static readonly CHECKERBOARD_IMAGE =
    "repeating-conic-gradient(rgba(128, 128, 128, 0.25) 0% 25%, transparent 0% 50%)";

  #onChange: ((hex: string) => void) | undefined;
  #committedHexDraft: string | null = null;

  constructor(
    modelOrOptions:
      | ColorPickerModel
      | {
          readonly initialHex: string;
          readonly controlled?: boolean | undefined;
          readonly showAlpha?: boolean | undefined;
          readonly disabled?: boolean | undefined;
          readonly contrastBackground?: string | undefined;
          readonly contrastMode?: "standard" | "high" | "apca-strict" | undefined;
        },
  ) {
    super(
      modelOrOptions instanceof ColorPickerModel
        ? modelOrOptions
        : new ColorPickerModel(modelOrOptions),
    );
  }

  static subscribeNoop(): () => void {
    return () => {};
  }

  static getServerEyeDropperSupport(): boolean {
    return false;
  }

  static hasEyeDropperSupport(): boolean {
    return (
      "EyeDropper" in globalThis && typeof Reflect.get(globalThis, "EyeDropper") === "function"
    );
  }

  static async sampleEyeDropperColor(): Promise<string | null> {
    const ctor: unknown = Reflect.get(globalThis, "EyeDropper");
    if (typeof ctor !== "function") {
      return null;
    }
    try {
      const instance: unknown = Reflect.construct(ctor, []);
      if (typeof instance === "object" && instance !== null) {
        const openFn: unknown = Reflect.get(instance, "open");
        if (typeof openFn === "function") {
          const result: unknown = await Reflect.apply(openFn, instance, []);
          if (typeof result === "object" && result !== null) {
            const hex: unknown = Reflect.get(result, "sRGBHex");
            if (typeof hex === "string" && isValidHexColor(hex)) {
              return hex;
            }
          }
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  static #resolveHorizontalRatio(event: ColorPointerEvent): number | null {
    const rect = event.currentTarget?.getBoundingClientRect?.();
    if (rect === undefined || rect.width <= 0) {
      return null;
    }
    return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  }

  static #resolvePlaneRatios(
    event: ColorPointerEvent,
  ): { readonly x: number; readonly y: number } | null {
    const rect = event.currentTarget?.getBoundingClientRect?.();
    if (rect === undefined || rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
    };
  }

  static #stepChannelValue(
    key: string,
    current: number,
    min: number,
    max: number,
    step: number,
  ): number | null {
    if (key === "ArrowRight" || key === "ArrowUp") {
      return Math.min(max, current + step);
    }
    if (key === "ArrowLeft" || key === "ArrowDown") {
      return Math.max(min, current - step);
    }
    if (key === "Home") {
      return min;
    }
    if (key === "End") {
      return max;
    }
    return null;
  }

  syncOptions(options: ColorPickerSyncOptions): void {
    this.#onChange = options.onChange;
    this.model.syncExternal(options);
  }

  commitHex(nextHex: string, onTactile?: () => void): string | null {
    const normalized = this.model.commitHex(nextHex);
    if (normalized === null) {
      return null;
    }
    onTactile?.();
    this.#onChange?.(normalized);
    return normalized;
  }

  commitOklch(next: OklchColor, onTactile?: () => void): string | null {
    const showAlpha = this.model.getState().showAlpha;
    const resolved = showAlpha ? next : { ...next, alpha: 1 };
    const hex = ColorSpaceController.oklchToSrgbHex(resolved);
    return this.commitHex(hex, onTactile);
  }

  handleEyeDropper(onTactile?: () => void): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    const run = async (): Promise<void> => {
      const sampled = await ColorPickerController.sampleEyeDropperColor();
      if (sampled !== null) {
        const latest = this.model.getState();
        const parsed = ColorSpaceController.parseToOklch(sampled);
        this.commitOklch(
          { ...parsed, alpha: latest.showAlpha ? latest.oklch.alpha : 1 },
          onTactile,
        );
      }
    };
    void run();
  }

  handlePlaneKeyDown(event: ColorChannelKeyEvent, onTactile?: () => void): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    const alphaChannel = state.showAlpha ? state.oklch.alpha : undefined;
    const stepDelta = event.shiftKey === true ? 0.01 : 0.04;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      this.commitHex(
        hsvToHex(state.planeHue, Math.min(1, state.hsv.s + stepDelta), state.hsv.v, alphaChannel),
        onTactile,
      );
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      this.commitHex(
        hsvToHex(state.planeHue, Math.max(0, state.hsv.s - stepDelta), state.hsv.v, alphaChannel),
        onTactile,
      );
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      this.commitHex(
        hsvToHex(state.planeHue, state.hsv.s, Math.min(1, state.hsv.v + stepDelta), alphaChannel),
        onTactile,
      );
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      this.commitHex(
        hsvToHex(state.planeHue, state.hsv.s, Math.max(0, state.hsv.v - stepDelta), alphaChannel),
        onTactile,
      );
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      this.commitHex(hsvToHex(state.planeHue, 0, 0, alphaChannel), onTactile);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      this.commitHex(hsvToHex(state.planeHue, 1, 1, alphaChannel), onTactile);
    }
  }

  handleAlphaKeyDown(event: ColorChannelKeyEvent, onTactile?: () => void): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    const currentPercent = Math.round(state.oklch.alpha * 100);
    const stepSize = event.shiftKey === true ? 1 : 5;
    const nextPercent = ColorPickerController.#stepChannelValue(
      event.key,
      currentPercent,
      0,
      100,
      stepSize,
    );
    if (nextPercent !== null) {
      event.preventDefault();
      this.commitOklch({ ...state.oklch, alpha: nextPercent / 100 }, onTactile);
    }
  }

  handleHueKeyDown(event: ColorChannelKeyEvent, onTactile?: () => void): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    const stepSize = event.shiftKey === true ? 1 : 5;
    const nextHue = ColorPickerController.#stepChannelValue(
      event.key,
      Math.round(state.oklch.h),
      0,
      360,
      stepSize,
    );
    if (nextHue !== null) {
      event.preventDefault();
      this.commitOklch({ ...state.oklch, h: nextHue }, onTactile);
    }
  }

  handleLightnessKeyDown(event: ColorChannelKeyEvent, onTactile?: () => void): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    const currentPercent = Math.round(state.oklch.l * 100);
    const stepSize = event.shiftKey === true ? 1 : 2;
    const nextPercent = ColorPickerController.#stepChannelValue(
      event.key,
      currentPercent,
      0,
      100,
      stepSize,
    );
    if (nextPercent !== null) {
      event.preventDefault();
      this.commitOklch({ ...state.oklch, l: nextPercent / 100 }, onTactile);
    }
  }

  handleChromaKeyDown(event: ColorChannelKeyEvent, onTactile?: () => void): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    const currentScaled = Number((state.oklch.c * 100).toFixed(2));
    const stepSize = event.shiftKey === true ? 0.25 : 1;
    const nextScaled = ColorPickerController.#stepChannelValue(
      event.key,
      currentScaled,
      0,
      40,
      stepSize,
    );
    if (nextScaled !== null) {
      event.preventDefault();
      this.commitOklch({ ...state.oklch, c: nextScaled / 100 }, onTactile);
    }
  }

  handleHexChange(nextText: string, onTactile?: () => void): void {
    const trimmed = nextText.trim();
    const digitCount = trimmed.length - 1;
    if ((digitCount === 6 || digitCount === 8) && isValidHexColor(trimmed)) {
      this.#committedHexDraft = trimmed;
      this.commitOklch(ColorSpaceController.parseToOklch(trimmed), onTactile);
    }
    this.model.setHexDraft(nextText);
  }

  handleHexFocus(focusVisible: boolean): void {
    this.#committedHexDraft = null;
    this.model.setHexFocus(true, focusVisible, this.model.getState().currentHex);
  }

  handleHexBlur(onTactile?: () => void): void {
    const state = this.model.getState();
    this.model.setHexFocus(false, false);
    const trimmed = state.hexDraft.trim();
    const isUnchanged =
      trimmed.toLowerCase() === state.currentHex.toLowerCase() ||
      trimmed === this.#committedHexDraft;
    if (!isUnchanged && isValidHexColor(trimmed)) {
      this.commitOklch(ColorSpaceController.parseToOklch(trimmed), onTactile);
    } else {
      this.model.setHexDraft(state.currentHex);
    }
  }

  handleChannelPointerDown(
    channel: ColorDragChannel,
    event: ColorPointerEvent,
    onTactile?: () => void,
  ): void {
    if (this.model.getState().disabled || DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId);
    this.model.setDraggingChannel(channel);
    this.#applyChannelPointer(channel, event, onTactile);
  }

  handleChannelPointerMove(
    channel: ColorDragChannel,
    event: ColorPointerEvent,
    onTactile?: () => void,
  ): void {
    const state = this.model.getState();
    if (state.draggingChannel !== channel || state.disabled) {
      return;
    }
    this.#applyChannelPointer(channel, event, onTactile);
  }

  handleChannelPointerEnd(event: ColorPointerEvent): void {
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId);
    this.model.setDraggingChannel(null);
  }

  handleSwatchKeyDown(
    currentIndex: number,
    event: ColorChannelKeyEvent,
    swatchCount: number,
    swatchNodes: readonly unknown[],
  ): void {
    if (this.model.getState().disabled || swatchCount === 0 || !isSwatchRovingKey(event.key)) {
      return;
    }
    const roving = new RovingFocusController({
      count: swatchCount,
      orientation: "grid",
      wrap: true,
      initialIndex: currentIndex,
    });
    const nextIndex = roving.move(event.key);
    if (nextIndex >= 0 && nextIndex !== currentIndex) {
      event.preventDefault();
      this.model.setFocusedSwatchIndex(nextIndex);
      DomInteractionController.focusDomElement(swatchNodes[nextIndex]);
    }
  }

  handleControlFocus(control: ColorFocusableControl, focusVisible: boolean): void {
    if (focusVisible) {
      this.model.setFocusedControl(control);
    }
  }

  handleControlBlur(control: ColorFocusableControl): void {
    this.model.clearFocusedControl(control);
  }

  handleSwatchFocus(index: number): void {
    this.model.setFocusedSwatchIndex(index);
  }

  handleSwatchBlur(index: number): void {
    this.model.clearFocusedSwatchIndex(index);
  }

  #applyChannelPointer(
    channel: ColorDragChannel,
    event: ColorPointerEvent,
    onTactile?: () => void,
  ): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    if (channel === "plane") {
      const ratios = ColorPickerController.#resolvePlaneRatios(event);
      if (ratios !== null) {
        const alphaChannel = state.showAlpha ? state.oklch.alpha : undefined;
        this.commitHex(hsvToHex(state.planeHue, ratios.x, 1 - ratios.y, alphaChannel), onTactile);
      }
      return;
    }
    const ratio = ColorPickerController.#resolveHorizontalRatio(event);
    if (ratio === null) {
      return;
    }
    if (channel === "hue") {
      this.commitOklch({ ...state.oklch, h: ratio * 360 }, onTactile);
      return;
    }
    if (channel === "lightness") {
      this.commitOklch({ ...state.oklch, l: ratio }, onTactile);
      return;
    }
    if (channel === "alpha") {
      this.commitOklch({ ...state.oklch, alpha: ratio }, onTactile);
      return;
    }
    this.commitOklch({ ...state.oklch, c: ratio * 0.4 }, onTactile);
  }
}
