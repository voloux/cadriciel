import { NativeTouchController } from "./native_touch_controller.js";

import type { NativeScrollAxis } from "../../native-style/index.js";
import type { NativeScrollAreaHandlers } from "../types/native_scroll_area_handlers.js";
import type { NativeTouchNode } from "../types/native_touch_node.js";
import type { SwipeDirection } from "../types/swipe_direction.js";

/** Tells the boxes inside of a React Native `ScrollView` whether a finger scrolls it. */
export class NativeScrollAreaController implements NativeTouchNode {
  readonly scrollAxis: NativeScrollAxis;
  readonly handlers: NativeScrollAreaHandlers;
  readonly #onHeldChange: (isHeld: boolean) => void;
  readonly #holders = new Set<object>();
  #offset: number | undefined;
  #contentSize = 0;
  #viewportSize = 0;

  constructor(scrollAxis: NativeScrollAxis, onHeldChange: (isHeld: boolean) => void) {
    this.scrollAxis = scrollAxis;
    this.#onHeldChange = onHeldChange;
    const isHorizontal = scrollAxis === "horizontal";
    this.handlers = {
      onTouchStart: (event): void => {
        // A touch whose view disappeared never ends, and must not lock the area forever.
        this.#releaseAll();
        NativeTouchController.open(event.nativeEvent, event.nativeEvent).enter(this);
      },
      onTouchEnd: (): void => {
        this.#releaseAll();
      },
      onTouchCancel: (): void => {
        this.#releaseAll();
      },
      onLayout: (event): void => {
        const { width, height } = event.nativeEvent.layout;
        this.#viewportSize = isHorizontal ? width : height;
      },
      onContentSizeChange: (width, height): void => {
        this.#contentSize = isHorizontal ? width : height;
      },
      onScroll: (event): void => {
        const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
        this.#offset = isHorizontal ? contentOffset.x : contentOffset.y;
        this.#contentSize = isHorizontal ? contentSize.width : contentSize.height;
        this.#viewportSize = isHorizontal ? layoutMeasurement.width : layoutMeasurement.height;
      },
    };
  }

  canScroll(direction: SwipeDirection): boolean {
    const isHorizontal = direction === "left" || direction === "right";
    const room = this.#contentSize - this.#viewportSize;
    if (isHorizontal !== (this.scrollAxis === "horizontal") || room < 1) {
      return false;
    }
    if (this.#offset === undefined && isHorizontal) {
      // Which side a row starts at depends on the direction of the device.
      return true;
    }
    const offset = this.#offset ?? 0;
    return direction === "down" || direction === "right" ? offset >= 1 : room - offset >= 1;
  }

  hold(touch: object, isHeld: boolean): void {
    const wasHeld = this.#holders.size > 0;
    if (isHeld) {
      this.#holders.add(touch);
    } else {
      this.#holders.delete(touch);
    }
    if (this.#holders.size > 0 !== wasHeld) {
      this.#onHeldChange(!wasHeld);
    }
  }

  #releaseAll(): void {
    if (this.#holders.size > 0) {
      this.#holders.clear();
      this.#onHeldChange(false);
    }
  }
}
