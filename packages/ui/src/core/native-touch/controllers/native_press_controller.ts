import { NodeBoundsReader } from "../../geometry/index.js";
import { NativeTouchController } from "./native_touch_controller.js";

import type { NativePress } from "../types/native_press.js";
import type { NativePressActions } from "../types/native_press_actions.js";
import type { NativePressHandlers } from "../types/native_press_handlers.js";
import type { NativeTouchNode } from "../types/native_touch_node.js";
import type { NativeTouchPoint } from "../types/native_touch_point.js";

/**
 * Presses a `Pressable` of React Native when the finger is on a box inside of it that waits for a
 * drag, such as the track of a switch. The box has the finger then, so the `Pressable` itself does
 * not hear of the touch.
 */
export class NativePressController implements NativePress, NativeTouchNode {
  readonly handlers: NativePressHandlers = {
    onTouchStart: ({ nativeEvent }): void => {
      const touch = NativeTouchController.open(nativeEvent, nativeEvent);
      touch.enter(this);
      if (this.#actions.onPress !== undefined && touch.takePress(this)) {
        this.#touch = touch;
        this.#setPressed(true);
      }
    },
    onTouchMove: ({ nativeEvent }): void => {
      this.#setPressed(this.#isPressedAt(nativeEvent));
    },
    onTouchEnd: ({ nativeEvent }): void => {
      const isPress = this.#isPressedAt(nativeEvent);
      this.#endTouch();
      if (isPress) {
        this.#actions.onPress?.();
      }
    },
    onTouchCancel: (): void => {
      this.#endTouch();
    },
  };

  #actions: NativePressActions = {};
  #node: unknown = null;
  #touch: NativeTouchController | null = null;
  #isPressed = false;

  readonly attachNode = (node: unknown): void => {
    this.#node = node;
  };

  syncActions(actions: NativePressActions): void {
    this.#actions = actions;
  }

  cancelTouch(touch: object): void {
    if (touch === this.#touch) {
      this.#endTouch();
    }
  }

  #isPressedAt({ pageX, pageY }: NativeTouchPoint): boolean {
    if (this.#touch?.isPressOf(this) !== true) {
      return false;
    }
    const bounds = NodeBoundsReader.read(this.#node);
    return (
      bounds === null ||
      (pageX >= bounds.left &&
        pageX <= bounds.right &&
        pageY >= bounds.top &&
        pageY <= bounds.bottom)
    );
  }

  #endTouch(): void {
    this.#touch = null;
    this.#setPressed(false);
  }

  #setPressed(isPressed: boolean): void {
    if (this.#isPressed === isPressed) {
      return;
    }
    this.#isPressed = isPressed;
    if (isPressed) {
      this.#actions.onPressIn?.();
    } else {
      this.#actions.onPressOut?.();
    }
  }
}
