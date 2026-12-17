import { BaseModel } from "@voloux/ui/core";
import { ColorSpaceController, ContrastGuardModel } from "@voloux/ui/tokens";

import { hsvToHex } from "../utils/hsv_to_hex.js";
import { parseHexToHsv } from "../utils/parse_hex_to_hsv.js";

import type { OklchColor } from "@voloux/ui/tokens";

import type { ColorDragChannel } from "../types/color_drag_channel.js";
import type { ColorFocusableControl } from "../types/color_focusable_control.js";
import type { ColorHsv } from "../types/color_hsv.js";
import type { ColorPickerState } from "../types/color_picker_state.js";

export class ColorPickerModel extends BaseModel<ColorPickerState> {
  #controlled: boolean;
  #contrastBackground: string;
  #contrastMode: "standard" | "high" | "apca-strict";

  constructor(options: {
    readonly initialHex: string;
    readonly controlled?: boolean | undefined;
    readonly showAlpha?: boolean | undefined;
    readonly disabled?: boolean | undefined;
    readonly contrastBackground?: string | undefined;
    readonly contrastMode?: "standard" | "high" | "apca-strict" | undefined;
  }) {
    const contrastBackground = options.contrastBackground ?? "#ffffff";
    const contrastMode = options.contrastMode ?? "standard";
    const derived = ColorPickerModel.#deriveColor(
      options.initialHex,
      contrastBackground,
      contrastMode,
    );

    super({
      currentHex: options.initialHex,
      hexDraft: options.initialHex,
      hexFocused: false,
      hexFocusVisible: false,
      draggingChannel: null,
      focusedControl: null,
      focusedSwatchIndex: null,
      disabled: options.disabled === true,
      showAlpha: options.showAlpha === true,
      ...derived,
    });
    this.#controlled = options.controlled === true;
    this.#contrastBackground = contrastBackground;
    this.#contrastMode = contrastMode;
  }

  static #resolveContrastRating(wcagRatio: number): string {
    if (wcagRatio >= 7) {
      return "AAA";
    }
    if (wcagRatio >= 4.5) {
      return "AA";
    }
    if (wcagRatio >= 3) {
      return "AA Large";
    }
    return "Fail";
  }

  static #deriveColor(
    hex: string,
    contrastBackground: string,
    contrastMode: "standard" | "high" | "apca-strict",
  ): {
    readonly oklch: OklchColor;
    readonly hsv: ColorHsv;
    readonly planeHue: number;
    readonly pureHueHex: string;
    readonly opaqueCurrentHex: string;
    readonly contrastWcagRatio: number;
    readonly contrastApcaLc: number;
    readonly contrastRating: string;
  } {
    const oklch = ColorSpaceController.parseToOklch(hex);
    const hsv = parseHexToHsv(hex);
    const planeHue = hsv.s > 0.001 && hsv.v > 0.001 ? hsv.h : oklch.h;
    const pureHueHex = hsvToHex(planeHue, 1, 1);
    const opaqueCurrentHex = ColorSpaceController.oklchToSrgbHex({ ...oklch, alpha: 1 });
    const guard = new ContrastGuardModel(contrastMode);
    const contrastWcagRatio = guard.computeWcagRatio(hex, contrastBackground);
    const contrastApcaLc = guard.computeApcaLc(hex, contrastBackground);
    const contrastRating = ColorPickerModel.#resolveContrastRating(contrastWcagRatio);
    return {
      oklch,
      hsv,
      planeHue,
      pureHueHex,
      opaqueCurrentHex,
      contrastWcagRatio,
      contrastApcaLc,
      contrastRating,
    };
  }

  syncExternal(options: {
    readonly controlled: boolean;
    readonly value?: string | undefined;
    readonly fallbackHex: string;
    readonly showAlpha: boolean;
    readonly disabled: boolean;
    readonly contrastBackground: string;
    readonly contrastMode: "standard" | "high" | "apca-strict";
  }): void {
    const contrastChanged =
      this.#contrastBackground !== options.contrastBackground ||
      this.#contrastMode !== options.contrastMode;
    this.#controlled = options.controlled;
    this.#contrastBackground = options.contrastBackground;
    this.#contrastMode = options.contrastMode;

    this.syncStateSilent((prev) => {
      const nextHex = options.controlled ? (options.value ?? options.fallbackHex) : prev.currentHex;
      if (
        prev.currentHex === nextHex &&
        prev.showAlpha === options.showAlpha &&
        prev.disabled === options.disabled &&
        !contrastChanged
      ) {
        return prev;
      }
      const derived = ColorPickerModel.#deriveColor(
        nextHex,
        this.#contrastBackground,
        this.#contrastMode,
      );
      return {
        ...prev,
        currentHex: nextHex,
        showAlpha: options.showAlpha,
        disabled: options.disabled,
        ...derived,
      };
    });
  }

  commitHex(nextHex: string): string | null {
    if (this.getState().disabled) {
      return null;
    }
    const normalized = nextHex.toLowerCase();
    if (!this.#controlled) {
      const derived = ColorPickerModel.#deriveColor(
        normalized,
        this.#contrastBackground,
        this.#contrastMode,
      );
      this.updateState((prev) => ({
        ...prev,
        currentHex: normalized,
        hexDraft: normalized,
        ...derived,
      }));
    } else {
      this.updateState((prev) =>
        prev.hexDraft === normalized ? prev : { ...prev, hexDraft: normalized },
      );
    }
    return normalized;
  }

  setHexDraft(hexDraft: string): void {
    this.updateState((prev) => (prev.hexDraft === hexDraft ? prev : { ...prev, hexDraft }));
  }

  setHexFocus(hexFocused: boolean, hexFocusVisible: boolean, hexDraft?: string): void {
    this.updateState((prev) => ({
      ...prev,
      hexFocused,
      hexFocusVisible,
      hexDraft: hexDraft ?? prev.hexDraft,
    }));
  }

  setDraggingChannel(draggingChannel: ColorDragChannel | null): void {
    this.updateState((prev) =>
      prev.draggingChannel === draggingChannel ? prev : { ...prev, draggingChannel },
    );
  }

  setFocusedControl(focusedControl: ColorFocusableControl | null): void {
    this.updateState((prev) =>
      prev.focusedControl === focusedControl ? prev : { ...prev, focusedControl },
    );
  }

  clearFocusedControl(control: ColorFocusableControl): void {
    this.updateState((prev) =>
      prev.focusedControl === control ? { ...prev, focusedControl: null } : prev,
    );
  }

  setFocusedSwatchIndex(focusedSwatchIndex: number | null): void {
    this.updateState((prev) =>
      prev.focusedSwatchIndex === focusedSwatchIndex ? prev : { ...prev, focusedSwatchIndex },
    );
  }

  clearFocusedSwatchIndex(index: number): void {
    this.updateState((prev) =>
      prev.focusedSwatchIndex === index ? { ...prev, focusedSwatchIndex: null } : prev,
    );
  }
}
