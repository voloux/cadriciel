import { PresentationModel } from "@voloux/ui/core";

import type { ImageOptions } from "../types/image_options.js";
import type { ImageState } from "../types/image_state.js";

export class ImageModel extends PresentationModel<ImageState> {
  constructor(options?: ImageOptions) {
    const resolved: ImageOptions = options ?? { src: "", reducedMotion: false, interactive: false };
    super(
      ImageModel.#deriveState(resolved, {
        loadedSrc: null,
        erroredSrc: null,
        hovered: false,
        pressed: false,
        focused: false,
      }),
    );
  }

  static #deriveState(
    options: ImageOptions,
    interactive: {
      readonly loadedSrc: string | null;
      readonly erroredSrc: string | null;
      readonly hovered: boolean;
      readonly pressed: boolean;
      readonly focused: boolean;
    },
  ): ImageState {
    const hasError = interactive.erroredSrc === options.src || options.src.length === 0;
    const isLoaded = interactive.loadedSrc === options.src;
    const showShimmer = !isLoaded && !hasError && !options.reducedMotion;

    return {
      ready: true,
      src: options.src,
      loadedSrc: interactive.loadedSrc,
      erroredSrc: interactive.erroredSrc,
      hasError,
      isLoaded,
      showShimmer,
      hovered: interactive.hovered,
      pressed: interactive.pressed,
      focused: interactive.focused,
      reducedMotion: options.reducedMotion,
      interactive: options.interactive,
    };
  }

  syncOptions(options: ImageOptions): void {
    this.syncStateSilent((prev) => {
      const next = ImageModel.#deriveState(options, {
        loadedSrc: prev.loadedSrc,
        erroredSrc: prev.erroredSrc,
        hovered: prev.hovered,
        pressed: prev.pressed,
        focused: prev.focused,
      });
      if (
        prev.ready === next.ready &&
        prev.src === next.src &&
        prev.hasError === next.hasError &&
        prev.isLoaded === next.isLoaded &&
        prev.showShimmer === next.showShimmer &&
        prev.reducedMotion === next.reducedMotion &&
        prev.interactive === next.interactive
      ) {
        return prev;
      }
      return next;
    });
  }

  markLoaded(src: string): void {
    this.updateState((prev) => {
      if (prev.loadedSrc === src) {
        return prev;
      }
      const isLoaded = prev.src === src;
      return {
        ...prev,
        loadedSrc: src,
        isLoaded,
        showShimmer: !isLoaded && !prev.hasError && !prev.reducedMotion,
      };
    });
  }

  markError(src: string): void {
    this.updateState((prev) => {
      if (prev.erroredSrc === src) {
        return prev;
      }
      const hasError = prev.src === src || prev.src.length === 0;
      return {
        ...prev,
        erroredSrc: src,
        hasError,
        showShimmer: !prev.isLoaded && !hasError && !prev.reducedMotion,
      };
    });
  }

  setHovered(hovered: boolean): void {
    this.updateState((prev) => (prev.hovered === hovered ? prev : { ...prev, hovered }));
  }

  setPressed(pressed: boolean): void {
    this.updateState((prev) => (prev.pressed === pressed ? prev : { ...prev, pressed }));
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => (prev.focused === focused ? prev : { ...prev, focused }));
  }
}
