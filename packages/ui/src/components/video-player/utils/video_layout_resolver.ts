import { TextScaleResolver } from "@voloux/ui/tokens";

import { videoPlayerDefaults } from "../constants/video_player_defaults.js";
import { formatMediaClock } from "./format_media_clock.js";

import type { VideoLayout } from "../types/video_layout.js";
import type { VideoLayoutInput } from "../types/video_layout_input.js";

/**
 * Chooses the controls that fit into one row, since a second one would cover most of a small
 * picture. What can be done in another way as well goes first.
 */
export class VideoLayoutResolver {
  /** About the width of a character of a monospaced font, in parts of the text size. */
  static readonly #CHARACTER_WIDTH = 0.62;

  static resolve(input: VideoLayoutInput): VideoLayout {
    const { tokens, width, durationSec } = input;
    if (width <= 0) {
      return { size: "regular", hasSkipAndVolume: true, hasDuration: true, hasRate: true };
    }

    const gap = tokens.spacing["1"] ?? 4;
    const iconButton = VideoLayoutResolver.#resolveButton(
      tokens,
      TextScaleResolver.resolve(tokens, videoPlayerDefaults.iconSize),
    );
    const captionsButton = VideoLayoutResolver.#resolveButton(
      tokens,
      VideoLayoutResolver.#resolveText(tokens, "CC".length),
    );
    const rateButton = VideoLayoutResolver.#resolveButton(
      tokens,
      VideoLayoutResolver.#resolveText(tokens, "1.25x".length),
    );
    // Both times get as long as the duration, and a minus sign may be added to the first one.
    const clockLength = formatMediaClock(durationSec).length;
    const clock = gap + VideoLayoutResolver.#resolveText(tokens, clockLength + 1);

    const padding = 2 * (tokens.spacing["3"] ?? 12);
    const groupGap = tokens.spacing["2"] ?? 8;
    const always = padding + groupGap + 3 * iconButton + captionsButton + clock + 3 * gap;
    const rate = gap + rateButton;
    const duration = VideoLayoutResolver.#resolveText(tokens, " / ".length + clockLength);
    const skipAndVolume = 2 * (gap + iconButton) + gap + videoPlayerDefaults.volumeWidth;

    const room = width - always;
    return {
      size: VideoLayoutResolver.#resolveSize(tokens, width),
      hasRate: room >= rate,
      hasDuration: room >= rate + duration,
      hasSkipAndVolume: room >= rate + duration + skipAndVolume,
    };
  }

  static #resolveSize(tokens: VideoLayoutInput["tokens"], width: number): VideoLayout["size"] {
    if (width < TextScaleResolver.resolveRoom(tokens, videoPlayerDefaults.regularWidth)) {
      return "small";
    }
    const wideWidth = TextScaleResolver.resolveRoom(tokens, videoPlayerDefaults.wideWidth);
    return width < wideWidth ? "regular" : "wide";
  }

  static #resolveText(tokens: VideoLayoutInput["tokens"], characters: number): number {
    return characters * tokens.typography.xs.fontSize * VideoLayoutResolver.#CHARACTER_WIDTH;
  }

  static #resolveButton(tokens: VideoLayoutInput["tokens"], content: number): number {
    return Math.max(
      TextScaleResolver.resolveRoom(tokens, videoPlayerDefaults.buttonSize),
      content + 2 * (tokens.spacing["1.5"] ?? 6),
    );
  }
}
