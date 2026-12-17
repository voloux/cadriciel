import { BaseModel, CollectionModel } from "@voloux/ui/core";

import { resolveCarouselIndex } from "../utils/resolve_carousel_index.js";

import type { CarouselModelOptions } from "../types/carousel_model_options.js";
import type { CarouselState } from "../types/carousel_state.js";

export class CarouselModel extends BaseModel<CarouselState> {
  readonly #collectionModel: CollectionModel<string>;
  #controlledIndex: number | undefined;
  #uncontrolledIndex: number;
  #loop: boolean;

  constructor(options: CarouselModelOptions) {
    const clampedInitial = resolveCarouselIndex(
      options.initialIndex ?? 0,
      options.slideIds.length,
      false,
    );
    const activeIndex = resolveCarouselIndex(
      options.index ?? clampedInitial,
      options.slideIds.length,
      false,
    );
    const collectionModel = new CollectionModel<string>(options.slideIds);
    collectionModel.setActiveIndex(activeIndex);

    super({
      activeIndex,
      hovered: false,
      focused: false,
      prevHovered: false,
      prevPressed: false,
      prevFocused: false,
      nextHovered: false,
      nextPressed: false,
      nextFocused: false,
    });

    this.#collectionModel = collectionModel;
    this.#controlledIndex = options.index;
    this.#uncontrolledIndex = clampedInitial;
    this.#loop = options.loop === true;
  }

  getCollectionModel(): CollectionModel<string> {
    return this.#collectionModel;
  }

  getSlideCount(): number {
    return this.#collectionModel.getState().items.length;
  }

  isLoop(): boolean {
    return this.#loop;
  }

  isControlled(): boolean {
    return this.#controlledIndex !== undefined;
  }

  syncOptions(options: CarouselModelOptions): void {
    this.#collectionModel.syncItems(options.slideIds);
    this.#controlledIndex = options.index;
    this.#loop = options.loop === true;

    const rawIndex = this.#controlledIndex ?? this.#uncontrolledIndex;
    const activeIndex = resolveCarouselIndex(rawIndex, options.slideIds.length, false);
    this.#collectionModel.setActiveIndex(activeIndex);

    this.syncStateSilent((prev) =>
      prev.activeIndex === activeIndex ? prev : { ...prev, activeIndex },
    );
  }

  goToIndex(
    targetIndex: number,
    useLoop: boolean,
  ): { readonly changed: boolean; readonly nextIndex: number; readonly hitBoundary: boolean } {
    const slideCount = this.getSlideCount();
    const currentIndex = this.getState().activeIndex;
    if (slideCount === 0) {
      return { changed: false, nextIndex: currentIndex, hitBoundary: false };
    }
    const nextIndex = resolveCarouselIndex(targetIndex, slideCount, useLoop);
    if (nextIndex === currentIndex) {
      return {
        changed: false,
        nextIndex: currentIndex,
        hitBoundary: !useLoop && targetIndex !== currentIndex,
      };
    }
    if (!this.isControlled()) {
      this.#uncontrolledIndex = nextIndex;
      this.#collectionModel.setActiveIndex(nextIndex);
      this.updateState((prev) => ({ ...prev, activeIndex: nextIndex }));
    }
    return { changed: true, nextIndex, hitBoundary: false };
  }

  setHovered(hovered: boolean): void {
    this.updateState((prev) => (prev.hovered === hovered ? prev : { ...prev, hovered }));
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => (prev.focused === focused ? prev : { ...prev, focused }));
  }

  setPrevState(patch: {
    readonly hovered?: boolean | undefined;
    readonly pressed?: boolean | undefined;
    readonly focused?: boolean | undefined;
  }): void {
    this.updateState((prev) => {
      const prevHovered = patch.hovered ?? prev.prevHovered;
      const prevPressed = patch.pressed ?? prev.prevPressed;
      const prevFocused = patch.focused ?? prev.prevFocused;
      if (
        prev.prevHovered === prevHovered &&
        prev.prevPressed === prevPressed &&
        prev.prevFocused === prevFocused
      ) {
        return prev;
      }
      return { ...prev, prevHovered, prevPressed, prevFocused };
    });
  }

  setNextState(patch: {
    readonly hovered?: boolean | undefined;
    readonly pressed?: boolean | undefined;
    readonly focused?: boolean | undefined;
  }): void {
    this.updateState((prev) => {
      const nextHovered = patch.hovered ?? prev.nextHovered;
      const nextPressed = patch.pressed ?? prev.nextPressed;
      const nextFocused = patch.focused ?? prev.nextFocused;
      if (
        prev.nextHovered === nextHovered &&
        prev.nextPressed === nextPressed &&
        prev.nextFocused === nextFocused
      ) {
        return prev;
      }
      return { ...prev, nextHovered, nextPressed, nextFocused };
    });
  }
}
