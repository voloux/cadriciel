import { BaseModel } from "@voloux/ui/core";
import { ColorSpaceController, ContrastGuardModel } from "@voloux/ui/tokens";

import { hsvToHex } from "../utils/hsv_to_hex.js";
import { toHexColor } from "../utils/to_hex_color.js";
import { ColorChannelsModel } from "./color_channels_model.js";

import type { OklchColor } from "@voloux/ui/tokens";

import type { ColorChannels } from "../types/color_channels.js";
import type { ColorDragChannel } from "../types/color_drag_channel.js";
import type { ColorFocusableControl } from "../types/color_focusable_control.js";
import type { ColorPickerState } from "../types/color_picker_state.js";

export class ColorPickerModel extends BaseModel<ColorPickerState> {
  #controlled: boolean;
  #contrastBackground: string;
  #contrastMode: "standard" | "high" | "apca-strict";
  /** The channels of the last color that was chosen, for when the app hands this color back. */
  #chosen: { readonly hex: string; readonly channels: ColorChannels } | undefined;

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
      ColorChannelsModel.fromHex(options.initialHex),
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
    channels: ColorChannels,
    contrastBackground: string,
    contrastMode: "standard" | "high" | "apca-strict",
  ): Pick<
    ColorPickerState,
    | keyof ColorChannels
    | "contrastApcaLc"
    | "contrastRating"
    | "contrastWcagRatio"
    | "opaqueCurrentHex"
    | "pureHueHex"
  > {
    const guard = new ContrastGuardModel(contrastMode);
    const contrastWcagRatio = guard.computeWcagRatio(hex, contrastBackground);
    // Named one by one: the channels can be those of the whole state before.
    const { oklch, chosenChroma, hsv, planeHue } = channels;
    return {
      oklch,
      chosenChroma,
      hsv,
      planeHue,
      pureHueHex: hsvToHex(planeHue, 1, 1),
      opaqueCurrentHex: ColorSpaceController.oklchToSrgbHex({
        ...ColorSpaceController.parseToOklch(hex),
        alpha: 1,
      }),
      contrastWcagRatio,
      contrastApcaLc: guard.computeApcaLc(hex, contrastBackground),
      contrastRating: ColorPickerModel.#resolveContrastRating(contrastWcagRatio),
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
        this.#resolveChannels(nextHex, prev),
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

  #resolveChannels(nextHex: string, prev: ColorPickerState): ColorChannels {
    if (nextHex === prev.currentHex) {
      return prev;
    }
    return nextHex === this.#chosen?.hex
      ? this.#chosen.channels
      : ColorChannelsModel.fromHex(nextHex, prev);
  }

  /** Takes over a color in any notation. A text that is no color changes nothing. */
  commitHex(nextHex: string): string | null {
    const hex = toHexColor(nextHex);
    return hex === null
      ? null
      : this.#commit(hex, ColorChannelsModel.fromHex(hex, this.getState()));
  }

  /**
   * Moves sliders. The others keep what was chosen for them, also while the color passes grey,
   * white, black, or a hue with less chroma.
   */
  commitChannels(patch: Partial<OklchColor>): string | null {
    const { oklch, chosenChroma, showAlpha } = this.getState();
    const chosen: OklchColor = { ...oklch, c: chosenChroma, ...patch };
    const hex = ColorSpaceController.oklchToSrgbHex(showAlpha ? chosen : { ...chosen, alpha: 1 });
    const channels = ColorChannelsModel.fromSliders(chosen, hex);
    return this.#commit(
      hex,
      patch.c === undefined ? channels : { ...channels, chosenChroma: channels.oklch.c },
    );
  }

  /** Moves the handle in the plane. */
  commitPlane(saturation: number, brightness: number): string | null {
    const state = this.getState();
    const hsv = {
      h: state.planeHue,
      s: Math.max(0, Math.min(1, saturation)),
      v: Math.max(0, Math.min(1, brightness)),
    };
    const hex = hsvToHex(hsv.h, hsv.s, hsv.v, state.showAlpha ? state.oklch.alpha : undefined);
    return this.#commit(hex, ColorChannelsModel.fromPlane(hsv, state));
  }

  #commit(hex: string, channels: ColorChannels): string | null {
    const { currentHex, disabled } = this.getState();
    if (disabled) {
      return null;
    }
    this.#chosen = { hex, channels };
    // An app that keeps the color itself hands it back, unless only a slider has moved.
    if (this.#controlled && hex !== currentHex) {
      this.updateState((prev) => (prev.hexDraft === hex ? prev : { ...prev, hexDraft: hex }));
      return hex;
    }
    const derived = ColorPickerModel.#deriveColor(
      hex,
      channels,
      this.#contrastBackground,
      this.#contrastMode,
    );
    this.updateState((prev) => ({ ...prev, currentHex: hex, hexDraft: hex, ...derived }));
    return hex;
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
