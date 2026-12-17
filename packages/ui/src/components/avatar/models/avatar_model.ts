import { PresentationModel } from "@voloux/ui/core";

import { deriveAvatarInitials } from "../utils/derive_avatar_initials.js";
import { deriveAvatarTone } from "../utils/derive_avatar_tone.js";

import type { AvatarOptions } from "../types/avatar_options.js";
import type { AvatarState } from "../types/avatar_state.js";

export class AvatarModel extends PresentationModel<AvatarState> {
  constructor(options?: AvatarOptions) {
    const resolved: AvatarOptions = options ?? {
      name: "",
      size: "md",
      shape: "circle",
      pulse: false,
      storyRing: false,
      decorative: false,
      reducedMotion: false,
    };
    super(AvatarModel.#deriveState(resolved, { failedSrc: null, loadedSrc: null, hovered: false }));
  }

  static #deriveState(
    options: AvatarOptions,
    interactive: {
      readonly failedSrc: string | null;
      readonly loadedSrc: string | null;
      readonly hovered: boolean;
    },
  ): AvatarState {
    const showImage =
      options.src !== undefined && options.src.length > 0 && interactive.failedSrc !== options.src;
    const isImageLoaded = showImage && interactive.loadedSrc === options.src;
    const hasName = options.name.trim().length > 0;
    const initials = deriveAvatarInitials(options.name);
    const resolvedTone = options.tone ?? deriveAvatarTone(options.name);

    let resolvedLabel = "User avatar";
    if (options.ariaLabel !== undefined) {
      resolvedLabel = options.ariaLabel;
    } else if (options.alt !== undefined && options.alt.length > 0) {
      resolvedLabel = options.alt;
    } else if (hasName) {
      resolvedLabel = options.name.trim();
    }
    if (options.presence !== undefined && options.ariaLabel === undefined) {
      resolvedLabel = `${resolvedLabel}, ${options.presence}`;
    }

    return {
      ready: true,
      src: options.src,
      failedSrc: interactive.failedSrc,
      loadedSrc: interactive.loadedSrc,
      hovered: interactive.hovered,
      showImage,
      isImageLoaded,
      hasName,
      initials,
      resolvedTone,
      resolvedShape: options.shape,
      size: options.size,
      presence: options.presence,
      pulse: options.pulse,
      storyRing: options.storyRing,
      decorative: options.decorative,
      resolvedLabel,
      reducedMotion: options.reducedMotion,
    };
  }

  syncOptions(options: AvatarOptions): void {
    this.syncStateSilent((prev) => {
      const next = AvatarModel.#deriveState(options, {
        failedSrc: prev.failedSrc,
        loadedSrc: prev.loadedSrc,
        hovered: prev.hovered,
      });
      if (
        prev.ready === next.ready &&
        prev.src === next.src &&
        prev.showImage === next.showImage &&
        prev.isImageLoaded === next.isImageLoaded &&
        prev.hasName === next.hasName &&
        prev.initials === next.initials &&
        prev.resolvedTone === next.resolvedTone &&
        prev.resolvedShape === next.resolvedShape &&
        prev.size === next.size &&
        prev.presence === next.presence &&
        prev.pulse === next.pulse &&
        prev.storyRing === next.storyRing &&
        prev.decorative === next.decorative &&
        prev.resolvedLabel === next.resolvedLabel &&
        prev.reducedMotion === next.reducedMotion
      ) {
        return prev;
      }
      return next;
    });
  }

  markImageError(src: string | undefined): void {
    if (src === undefined) {
      return;
    }
    this.updateState((prev) => {
      if (prev.failedSrc === src) {
        return prev;
      }
      return { ...prev, failedSrc: src, showImage: false, isImageLoaded: false };
    });
  }

  markImageLoad(src: string | undefined): void {
    if (src === undefined) {
      return;
    }
    this.updateState((prev) => {
      if (prev.loadedSrc === src) {
        return prev;
      }
      return { ...prev, loadedSrc: src, isImageLoaded: prev.showImage && prev.src === src };
    });
  }

  setHovered(hovered: boolean): void {
    this.updateState((prev) => (prev.hovered === hovered ? prev : { ...prev, hovered }));
  }
}
