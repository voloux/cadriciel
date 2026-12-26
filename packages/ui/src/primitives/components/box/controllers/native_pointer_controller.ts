import { NativeTouchController, NodeBoundsReader, TouchActionResolver } from "@voloux/ui/core";

import { BoxModel } from "../models/box_model.js";

import type {
  NativeTouchEvent,
  NativeTouchNode,
  NativeTouchPoint,
  NodeBounds,
} from "@voloux/ui/core";

import type { BoxPointerEvent } from "../types/box_pointer_event.js";
import type { NativePointerOptions } from "../types/native_pointer_options.js";

/**
 * Turns the touches of React Native into the pointer events of a browser: they reach the containers
 * around a box as well, know where the box is, and can be captured. Browsers scroll instead of
 * dragging where nothing handles a drag, and so does this.
 *
 * React Native itself knows one view that a touch belongs to, its responder. A box asks to be it
 * when it is clicked and when it has captured the finger, which ends the press of a button in it. A
 * box that only waits for a drag leaves the press to the button or clicked box around it.
 */
export class NativePointerController implements NativeTouchNode {
  static readonly #NOWHERE: NodeBounds = {
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    width: 0,
    height: 0,
  };

  /** Handlers for the `View` of a box. */
  readonly handlers = {
    onTouchStart: (event: NativeTouchEvent): void => {
      this.#handleTouchStart(event);
    },
    onTouchMove: (event: NativeTouchEvent): void => {
      this.#handleTouchMove(event);
    },
    onTouchEnd: (event: NativeTouchEvent): void => {
      this.#handleTouchEnd(event);
    },
    onTouchCancel: (event: NativeTouchEvent): void => {
      for (const { touch } of this.#readTouches(event)) {
        this.cancelTouch(touch);
      }
    },
    onStartShouldSetResponder: (): boolean =>
      this.#options.onClick !== undefined ||
      TouchActionResolver.claimsBothAxes(this.#options.touchAction),
    onMoveShouldSetResponder: (): boolean => this.#isDragged(),
    // Keeps the scrolling containers of Android, which take a finger without asking, from it.
    onResponderGrant: (): boolean => {
      this.#isResponder = true;
      return this.#isDragged() || TouchActionResolver.claimsBothAxes(this.#options.touchAction);
    },
    onResponderRelease: (): void => {
      this.#isResponder = false;
      this.#isClick = true;
    },
    onResponderTerminate: (): void => {
      this.#isResponder = false;
    },
    onResponderTerminationRequest: (): boolean => !this.#isDragged(),
  };

  readonly #touches = new Map<number, NativeTouchController>();
  #options: NativePointerOptions = {};
  #node: unknown = null;
  #lastBounds: NodeBounds | null = null;
  #isClick = false;
  #isMultiTouch = false;
  #isResponder = false;

  get touchAction(): string | undefined {
    return this.#options.touchAction;
  }

  get holdsTouch(): boolean | undefined {
    return this.#options.holdsTouch;
  }

  readonly attachNode = (node: unknown): void => {
    this.#node = node;
  };

  syncOptions(options: NativePointerOptions): void {
    this.#options = options;
  }

  /** Where the box is, in the coordinates of its events. */
  getBoundingClientRect(): NodeBounds {
    this.#lastBounds = NodeBoundsReader.read(this.#node) ?? this.#lastBounds;
    return this.#lastBounds ?? NativePointerController.#NOWHERE;
  }

  setPointerCapture(pointerId: number): void {
    this.#touches.get(pointerId)?.capture(this);
  }

  releasePointerCapture(pointerId: number): void {
    this.#touches.get(pointerId)?.release(this);
  }

  hasPointerCapture(pointerId: number): boolean {
    return this.#touches.get(pointerId)?.isCapturedBy(this) === true;
  }

  cancelTouch(touch: object): void {
    for (const [pointerId, own] of this.#touches) {
      if (own === touch) {
        this.#touches.delete(pointerId);
        const pointerEvent = this.#createEvent(own, 0);
        this.#options.onPointerCancel?.(pointerEvent);
        this.#options.onPointerLeave?.(pointerEvent);
      }
    }
  }

  /** The fingers that an event is about. The old architecture sends an event for each of them. */
  static #readPoints({ nativeEvent }: NativeTouchEvent): readonly NativeTouchPoint[] {
    const { changedTouches, targetTouches } = nativeEvent;
    if (changedTouches === undefined || targetTouches === undefined) {
      return [nativeEvent];
    }
    const ownIds = new Set(targetTouches.map((point) => point.identifier));
    const points = changedTouches.filter((point) => ownIds.has(point.identifier));
    return points.length > 0 ? points : [nativeEvent];
  }

  #handleTouchStart(event: NativeTouchEvent): void {
    this.#isClick = false;
    for (const point of NativePointerController.#readPoints(event)) {
      const touch = NativeTouchController.open(event.nativeEvent, point);
      touch.enter(this);
      this.#touches.set(touch.pointerId, touch);
      this.#isMultiTouch = this.#touches.size > 1;
      this.#assignPress(touch);
      const pointerEvent = this.#createEvent(touch, 1, event.nativeEvent);
      // A finger enters a box by touching it, and leaves it by letting go.
      this.#options.onPointerEnter?.(pointerEvent);
      if (!NativeTouchController.isStopped(event.nativeEvent)) {
        this.#options.onPointerDown?.(pointerEvent);
      }
    }
  }

  #handleTouchMove(event: NativeTouchEvent): void {
    for (const { point, touch } of this.#readTouches(event)) {
      touch.move(point);
      const isHeard = this.#touches.has(touch.pointerId) && touch.reaches(this);
      if (isHeard && !NativeTouchController.isStopped(event.nativeEvent)) {
        this.#options.onPointerMove?.(this.#createEvent(touch, 1, event.nativeEvent));
      }
    }
  }

  #handleTouchEnd(event: NativeTouchEvent): void {
    const isClick = this.#isClick && !this.#isMultiTouch;
    this.#isClick = false;
    for (const { point, touch } of this.#readTouches(event)) {
      touch.move(point);
      if (!this.#touches.has(touch.pointerId)) {
        continue;
      }
      // Handlers of the release let go of the finger, and it no longer counts as a drag then.
      const isOwnClick = isClick && (touch.isTap || !touch.isDrag);
      const pointerEvent = this.#createEvent(touch, 0, event.nativeEvent);
      if (touch.reaches(this) && !NativeTouchController.isStopped(event.nativeEvent)) {
        this.#options.onPointerUp?.(pointerEvent);
      }
      this.#options.onPointerLeave?.(pointerEvent);
      if ((isOwnClick || touch.isPressOf(this)) && this.#contains(point)) {
        this.#options.onClick?.(pointerEvent);
      }
      this.#touches.delete(touch.pointerId);
    }
  }

  #assignPress(touch: NativeTouchController): void {
    if (this.#options.onClick !== undefined) {
      touch.takePress(this);
    } else if (this.#isResponder && this.#touches.size === 1) {
      touch.passPress();
    }
  }

  #readTouches(
    event: NativeTouchEvent,
  ): ReadonlyArray<{ readonly point: NativeTouchPoint; readonly touch: NativeTouchController }> {
    return NativePointerController.#readPoints(event).flatMap((point) => {
      const touch = this.#touches.get(NativeTouchController.readPointerId(point));
      return touch === undefined ? [] : [{ point, touch }];
    });
  }

  #isDragged(): boolean {
    return [...this.#touches.values()].some((touch) => touch.isDrag && touch.isCapturedBy(this));
  }

  #contains({ pageX, pageY }: NativeTouchPoint): boolean {
    const { left, right, top, bottom, width, height } = this.getBoundingClientRect();
    return (
      width === 0 ||
      height === 0 ||
      (pageX >= left && pageX <= right && pageY >= top && pageY <= bottom)
    );
  }

  #createEvent(
    touch: NativeTouchController,
    buttons: 0 | 1,
    nativeEvent?: object,
  ): BoxPointerEvent & { readonly nativeEvent: object } {
    const { pageX, pageY, timestamp } = touch.point;
    return {
      ...BoxModel.createNativePointerEvent(pageX, pageY),
      buttons,
      pointerId: touch.pointerId,
      pointerType: "touch",
      timeStamp: timestamp,
      currentTarget: this,
      nativeEvent: touch,
      stopPropagation: (): void => {
        if (nativeEvent !== undefined) {
          NativeTouchController.stop(nativeEvent);
        }
      },
    };
  }
}
