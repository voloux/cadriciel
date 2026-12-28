import { formatMediaClock } from "./format_media_clock.js";

import type { MediaProgress } from "../types/media_progress.js";

/** The time that has passed, or the time that is left with a minus sign, and the whole duration. */
export function formatMediaProgress(progress: MediaProgress): string {
  const { currentTime, duration, isRemaining, isRtl, hasDuration = true } = progress;
  let clock = formatMediaClock(currentTime);
  if (isRemaining) {
    clock = `-${formatMediaClock(duration - currentTime)}`;
    // Among text from right to left, the minus sign would move behind the number.
    clock = isRtl ? `\u2066${clock}\u2069` : clock;
  }
  return hasDuration ? `${clock} / ${formatMediaClock(duration)}` : clock;
}
