import { BaseController } from "@voloux/ui/core";

import { VideoPrimitiveModel } from "../models/video_primitive_model.js";

import type { VideoPrimitiveState } from "../types/video_primitive_state.js";

export class VideoPrimitiveController extends BaseController<
  VideoPrimitiveState,
  VideoPrimitiveModel
> {
  static readonly SEEK_DRIFT_THRESHOLD = VideoPrimitiveModel.SEEK_DRIFT_THRESHOLD;

  constructor(initial?: Partial<VideoPrimitiveState>) {
    super(new VideoPrimitiveModel(initial));
  }

  static clampVolume(volume: number): number {
    return VideoPrimitiveModel.clampVolume(volume);
  }

  static shouldSeek(actualTime: number, requestedTime: number): boolean {
    return VideoPrimitiveModel.shouldSeek(actualTime, requestedTime);
  }

  static hasPoster(poster: string | undefined): boolean {
    return VideoPrimitiveModel.hasPoster(poster);
  }

  /**
   * Starts the playback. Calls `onRefusal` if the browser does not allow it without a press, or
   * cannot play the file.
   */
  static async playSafely(
    el: { readonly play: () => Promise<void> },
    onRefusal?: () => void,
  ): Promise<void> {
    try {
      await el.play();
    } catch (error: unknown) {
      // A start also fails when a pause or another file comes before it, which is no refusal.
      if (
        error instanceof Error &&
        (error.name === "NotAllowedError" || error.name === "NotSupportedError")
      ) {
        onRefusal?.();
      }
    }
  }

  static syncCaptionTracks(
    el: { readonly textTracks: Iterable<{ mode: "disabled" | "hidden" | "showing" }> },
    enabled: boolean,
  ): void {
    const mode = enabled ? "showing" : "hidden";
    for (const track of el.textTracks) {
      if (track.mode !== mode) {
        track.mode = mode;
      }
    }
  }

  /** The text of the captions that are due right now, without their markup. */
  static readCaption(
    tracks: Iterable<{ readonly activeCues: Iterable<object> | null | undefined }>,
  ): string {
    const texts: string[] = [];
    for (const track of tracks) {
      for (const cue of track.activeCues ?? []) {
        if (VideoPrimitiveController.#isTextCue(cue)) {
          texts.push(cue.getCueAsHTML().textContent.trim());
        }
      }
    }
    return texts.filter((text) => text !== "").join("\n");
  }

  /**
   * Reports the captions that are due, now and whenever they change. Returns a function that stops
   * the reports.
   */
  static watchCaptions(
    el: Pick<HTMLVideoElement, "textTracks">,
    onCaption: (text: string) => void,
  ): () => void {
    const tracks = [...el.textTracks];
    const report = (): void => {
      onCaption(VideoPrimitiveController.readCaption(tracks));
    };
    for (const track of tracks) {
      track.addEventListener("cuechange", report);
    }
    report();
    return (): void => {
      for (const track of tracks) {
        track.removeEventListener("cuechange", report);
      }
    };
  }

  /**
   * Keeps the browser from drawing captions that the app draws. The fullscreen of an iPhone shows
   * nothing but the video, so there the browser takes over. Returns a function that ends this.
   */
  static takeOverCaptions(
    el: Pick<HTMLVideoElement, "addEventListener" | "removeEventListener" | "textTracks">,
    enabled: boolean,
  ): () => void {
    const { textTracks } = el;
    let isVideoAlone = false;
    const enter = (): void => {
      isVideoAlone = true;
      VideoPrimitiveController.syncCaptionTracks(el, enabled);
    };
    const leave = (): void => {
      isVideoAlone = false;
      VideoPrimitiveController.syncCaptionTracks(el, false);
    };
    // A browser that is set to always show captions turns them on by itself.
    const keepHidden = (): void => {
      if (!isVideoAlone) {
        VideoPrimitiveController.syncCaptionTracks(el, false);
      }
    };
    keepHidden();
    el.addEventListener("webkitbeginfullscreen", enter);
    el.addEventListener("webkitendfullscreen", leave);
    textTracks.addEventListener("change", keepHidden);
    return (): void => {
      el.removeEventListener("webkitbeginfullscreen", enter);
      el.removeEventListener("webkitendfullscreen", leave);
      textTracks.removeEventListener("change", keepHidden);
    };
  }

  static #isTextCue(cue: object): cue is Pick<VTTCue, "getCueAsHTML"> {
    return "getCueAsHTML" in cue && typeof cue.getCueAsHTML === "function";
  }
}
