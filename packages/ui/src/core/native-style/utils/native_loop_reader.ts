import { CssValueReader } from "../../mvc/utils/css_value_reader.js";

import type { NativeLoop } from "../types/native_loop.js";
import type { NativeLoopFrames } from "../types/native_loop_frames.js";

/**
 * Reads the endless animations of a web style, such as the rotation of a spinner, for React Native,
 * which knows no CSS animations. Those that end, such as entrances, are left out: what they bring
 * in is simply there.
 */
export class NativeLoopReader {
  /** The endless ones among the keyframes of `RuntimeCssView`. */
  static readonly #FRAMES: ReadonlyMap<string, NativeLoopFrames> = new Map<
    string,
    NativeLoopFrames
  >([
    ["vx-spin", { times: [0, 1], rotate: ["0deg", "360deg"] }],
    ["vx-pulse", { times: [0, 0.5, 1], opacity: [1, 0.45, 1] }],
    ["vx-pulse-soft", { times: [0, 0.5, 1], opacity: [1, 0.25, 1] }],
    // React Native cannot move a gradient over a placeholder, which breathes instead.
    ["vx-shimmer", { times: [0, 0.5, 1], opacity: [1, 0.55, 1] }],
    ["vx-pulse-ring", { times: [0, 0.7, 1], opacity: [0.7, 0, 0], scale: [0.9, 1.85, 1.85] }],
    ["vx-indeterminate", { times: [0, 0.5, 1], shiftX: [-1, 0, 1], scaleX: [0.4, 0.6, 0.4] }],
    [
      "vx-bounce-dot",
      {
        times: [0, 0.4, 0.8, 1],
        opacity: [0.45, 1, 0.45, 0.45],
        scale: [0.9, 1.1, 0.9, 0.9],
        translateY: [0, -4, 0, 0],
      },
    ],
  ]);
  static readonly #TIME = /^(\d*\.?\d+)(m?s)$/u;

  static read(style: {
    readonly animation?: string | undefined;
    readonly animationPlayState?: string | undefined;
  }): NativeLoop | undefined {
    if (style.animationPlayState === "paused") {
      return undefined;
    }
    for (const animation of CssValueReader.splitList(style.animation)) {
      const parts = CssValueReader.split(animation);
      const name = parts.find((part) => NativeLoopReader.#FRAMES.has(part));
      const frames = name === undefined ? undefined : NativeLoopReader.#FRAMES.get(name);
      const [durationMs = 0, delayMs = 0] = parts.flatMap((part) =>
        NativeLoopReader.#readTime(part),
      );
      if (frames !== undefined && durationMs > 0 && parts.includes("infinite")) {
        return { ...frames, durationMs, delayMs, isLinear: parts.includes("linear") };
      }
    }
    return undefined;
  }

  static #readTime(value: string): readonly number[] {
    const match = NativeLoopReader.#TIME.exec(value);
    return match === null ? [] : [Number(match[1]) * (match[2] === "s" ? 1000 : 1)];
  }
}
