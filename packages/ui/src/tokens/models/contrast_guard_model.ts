import { OklchColorModel } from "./oklch_color_model.js";

import type { OklchColor } from "../types/oklch_color.js";

export class ContrastGuardModel {
  readonly contrastMode: "standard" | "high" | "apca-strict";

  constructor(contrastMode: "standard" | "high" | "apca-strict" = "standard") {
    this.contrastMode = contrastMode;
  }

  computeWcagRatio(foregroundHex: string, backgroundHex: string): number {
    const fg = OklchColorModel.oklchToRgb(OklchColorModel.parseToOklch(foregroundHex));
    const bg = OklchColorModel.oklchToRgb(OklchColorModel.parseToOklch(backgroundHex));
    const l1 = this.#srgbToLuminance(fg.r, fg.g, fg.b);
    const l2 = this.#srgbToLuminance(bg.r, bg.g, bg.b);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
  }

  computeApcaLc(foregroundHex: string, backgroundHex: string): number {
    const fg = OklchColorModel.oklchToRgb(OklchColorModel.parseToOklch(foregroundHex));
    const bg = OklchColorModel.oklchToRgb(OklchColorModel.parseToOklch(backgroundHex));
    const yTxt = this.#apcaLuminance(fg.r, fg.g, fg.b);
    const yBg = this.#apcaLuminance(bg.r, bg.g, bg.b);
    if (Math.abs(yBg - yTxt) < 0.0005) {
      return 0;
    }
    const raw =
      yBg > yTxt ? (yBg ** 0.56 - yTxt ** 0.57) * 1.14 : (yBg ** 0.65 - yTxt ** 0.62) * 1.14;
    if (Math.abs(raw) < 0.1) {
      return 0;
    }
    const scaled = raw > 0 ? (raw - 0.027) * 100 : (raw + 0.027) * 100;
    return Number(Math.abs(scaled).toFixed(1));
  }

  getThresholds(kind: "text" | "ui"): { readonly minWcag: number; readonly minApca: number } {
    switch (this.contrastMode) {
      case "high": {
        return kind === "text" ? { minWcag: 7, minApca: 75 } : { minWcag: 4.5, minApca: 60 };
      }
      case "apca-strict": {
        return kind === "text" ? { minWcag: 4.5, minApca: 70 } : { minWcag: 3, minApca: 55 };
      }
      case "standard": {
        return kind === "text" ? { minWcag: 4.5, minApca: 58 } : { minWcag: 3, minApca: 45 };
      }
    }
  }

  /**
   * Returns `ink` unchanged when it is readable on every background. Otherwise shifts only its
   * lightness, in the smallest step that works, so an adjusted color stays recognizably close to
   * the configured one instead of jumping to a generic dark or light ink.
   *
   * List backgrounds from most to least important: when no single ink can satisfy all of them (for
   * example a light canvas combined with a near-black recessed fill), the last ones are dropped.
   */
  resolveNearestReadable(ink: OklchColor, backgroundHexes: readonly string[]): string {
    const opaqueInk = { ...ink, alpha: 1 };
    const exactHex = OklchColorModel.oklchToSrgbHex(opaqueInk);
    if (backgroundHexes.every((background) => this.passes(exactHex, background, "text"))) {
      return exactHex;
    }

    const { minWcag } = this.getThresholds("text");
    const worstRatio = (candidate: string): number =>
      Math.min(...backgroundHexes.map((item) => this.computeWcagRatio(candidate, item)));
    const darkenFirst = worstRatio("#000000") >= worstRatio("#ffffff");

    for (const direction of darkenFirst ? [-1, 1] : [1, -1]) {
      for (let step = 1; step <= 100; step += 1) {
        const l = opaqueInk.l + direction * step * 0.01;
        if (l < 0.04 || l > 0.99) {
          break;
        }
        const candidate = OklchColorModel.oklchToSrgbHex({ ...opaqueInk, l });
        if (
          worstRatio(candidate) >= minWcag &&
          backgroundHexes.every((background) => this.passes(candidate, background, "text"))
        ) {
          return candidate;
        }
      }
    }

    if (backgroundHexes.length > 1) {
      return this.resolveNearestReadable(ink, backgroundHexes.slice(0, -1));
    }
    return darkenFirst ? "#000000" : "#ffffff";
  }

  /**
   * Counterpart of `resolveNearestReadable` for quiet shapes, whose fill gives way to the text on
   * it: returns `fill` unchanged when every ink is readable on it, and otherwise brings it as close
   * to `quietFill`, a weaker shade of it, as the text needs. Where not even that one carries the
   * text, nothing is gained by moving, and `fill` stays.
   */
  resolveReadableFill(fillHex: string, quietFillHex: string, inkHexes: readonly string[]): string {
    const carriesText = (background: string): boolean =>
      inkHexes.every((ink) => this.passes(ink, background, "text"));
    if (carriesText(fillHex) || !carriesText(quietFillHex)) {
      return fillHex;
    }
    const fill = OklchColorModel.parseToOklch(fillHex);
    const quiet = OklchColorModel.parseToOklch(quietFillHex);
    for (let step = 9; step >= 1; step -= 1) {
      const share = step / 10;
      const candidate = OklchColorModel.oklchToSrgbHex({
        ...fill,
        l: quiet.l + (fill.l - quiet.l) * share,
        c: quiet.c + (fill.c - quiet.c) * share,
      });
      if (carriesText(candidate)) {
        return candidate;
      }
    }
    return quietFillHex;
  }

  /**
   * Whether a solid fill reads as a shape of its own against the surfaces behind it.
   *
   * In a dark scheme a fill has to reach 3:1 (WCAG 1.4.11, in every contrast mode), because dark
   * hues such as black, navy, and aubergine are indistinguishable from near-black surfaces. In a
   * light scheme only fills that match the backdrop in both luminance and chroma are rejected, so
   * bright brand colors such as yellow stay exact on white. An `exact` fill is one the application
   * asked to keep unchanged, so it is only rejected once it is practically invisible.
   */
  isFillVisible(
    fillHex: string,
    backdropHexes: readonly string[],
    scheme: "light" | "dark",
    exact = false,
  ): boolean {
    const fill = OklchColorModel.parseToOklch(fillHex);
    return backdropHexes.every((backdropHex) => {
      const ratio = this.computeWcagRatio(fillHex, backdropHex);
      if (scheme === "dark") {
        return ratio >= (exact ? 1.5 : 3);
      }
      const difference = OklchColorModel.computeDeltaE(
        fill,
        OklchColorModel.parseToOklch(backdropHex),
      );
      return exact ? ratio >= 1.1 || difference >= 0.04 : ratio >= 1.3 || difference >= 0.1;
    });
  }

  passes(foregroundHex: string, backgroundHex: string, kind: "text" | "ui" = "text"): boolean {
    const thresholds = this.getThresholds(kind);
    const wcag = this.computeWcagRatio(foregroundHex, backgroundHex);
    const apca = this.computeApcaLc(foregroundHex, backgroundHex);
    if (this.contrastMode === "apca-strict" || this.contrastMode === "high") {
      return wcag >= thresholds.minWcag && apca >= thresholds.minApca;
    }
    return wcag >= thresholds.minWcag || apca >= thresholds.minApca;
  }

  selectOnSolidForeground(backgroundHex: string, kind: "text" | "ui" = "text"): string {
    const bgOklch = OklchColorModel.parseToOklch(backgroundHex);
    const whiteCandidate = OklchColorModel.oklchToSrgbHex({
      l: 0.99,
      c: 0.004,
      h: bgOklch.h,
      alpha: 1,
    });
    const blackCandidate = OklchColorModel.oklchToSrgbHex({
      l: 0.08,
      c: 0.006,
      h: bgOklch.h,
      alpha: 1,
    });

    const whiteApca = this.computeApcaLc("#ffffff", backgroundHex);
    const blackApca = this.computeApcaLc("#000000", backgroundHex);
    const goLight = whiteApca >= 60 || whiteApca >= blackApca - 5;

    const candidates = goLight
      ? ["#ffffff", whiteCandidate, blackCandidate, "#000000"]
      : [blackCandidate, "#000000", "#ffffff", whiteCandidate];

    for (const candidate of candidates) {
      if (this.passes(candidate, backgroundHex, kind)) {
        return candidate;
      }
    }

    const whiteRatio = this.computeWcagRatio("#ffffff", backgroundHex);
    const blackRatio = this.computeWcagRatio("#000000", backgroundHex);
    return whiteRatio >= blackRatio ? "#ffffff" : "#000000";
  }

  ensureAccessibleForeground(
    backgroundHex: string,
    preferredForeground?: OklchColor,
    kind: "text" | "ui" = "text",
  ): string {
    if (preferredForeground === undefined) {
      return this.selectOnSolidForeground(backgroundHex, kind);
    }

    const thresholds = this.getThresholds(kind);
    const baseHue = preferredForeground.h;
    const baseChroma = Math.min(preferredForeground.c, 0.04);

    const whiteCandidate = OklchColorModel.oklchToSrgbHex({
      l: 0.99,
      c: 0.004,
      h: baseHue,
      alpha: 1,
    });
    const blackCandidate = OklchColorModel.oklchToSrgbHex({
      l: 0.08,
      c: 0.006,
      h: baseHue,
      alpha: 1,
    });

    const whiteRatio = this.computeWcagRatio(whiteCandidate, backgroundHex);
    const blackRatio = this.computeWcagRatio(blackCandidate, backgroundHex);
    const goLight = whiteRatio >= blackRatio;

    const preferredHex = OklchColorModel.oklchToSrgbHex(preferredForeground);
    if (
      this.computeWcagRatio(preferredHex, backgroundHex) >= thresholds.minWcag &&
      this.computeApcaLc(preferredHex, backgroundHex) >= thresholds.minApca
    ) {
      return preferredHex;
    }

    for (let step = 0; step <= 24; step += 1) {
      const t = step / 24;
      const l = goLight ? 0.72 + t * 0.27 : 0.42 - t * 0.36;
      const candidate = OklchColorModel.oklchToSrgbHex({
        l: Math.max(0.04, Math.min(0.995, l)),
        c: baseChroma * (1 - t * 0.8),
        h: baseHue,
        alpha: 1,
      });
      if (
        this.computeWcagRatio(candidate, backgroundHex) >= thresholds.minWcag &&
        this.computeApcaLc(candidate, backgroundHex) >= thresholds.minApca
      ) {
        return candidate;
      }
    }

    return goLight ? "#ffffff" : "#000000";
  }

  #srgbChannelToLinear(v: number): number {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }

  #srgbToLuminance(r: number, g: number, b: number): number {
    return (
      0.2126 * this.#srgbChannelToLinear(r) +
      0.7152 * this.#srgbChannelToLinear(g) +
      0.0722 * this.#srgbChannelToLinear(b)
    );
  }

  #apcaLuminance(r: number, g: number, b: number): number {
    const raw =
      0.2126729 * (r / 255) ** 2.4 + 0.7151522 * (g / 255) ** 2.4 + 0.072175 * (b / 255) ** 2.4;
    return raw > 0.022 ? raw : raw + (0.022 - raw) ** Math.SQRT2;
  }
}
