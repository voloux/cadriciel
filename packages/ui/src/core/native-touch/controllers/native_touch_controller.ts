import { TouchActionResolver } from "../styles/touch_action_resolver.js";

import type { NativeTouchNode } from "../types/native_touch_node.js";
import type { NativeTouchPoint } from "../types/native_touch_point.js";
import type { SwipeDirection } from "../types/swipe_direction.js";

/**
 * One finger on a React Native screen. A browser decides whether a finger scrolls or drags, and who
 * hears of it. React Native leaves that to the views, so all of them enter the touch, from the
 * innermost one outward, and it decides by the rules of the browser.
 */
export class NativeTouchController {
  /** Movement in px after which the direction of a finger is known. */
  static readonly #DIRECTION_DISTANCE_PX = 3;

  /** Movement in px up to which a finger taps, even on something that it can drag. */
  static readonly #TAP_DISTANCE_PX = 6;

  /** The touches that views have entered, by the event that began them. */
  static readonly #touches = new WeakMap<object, Map<number, NativeTouchController>>();

  static readonly #stoppedEvents = new WeakSet<object>();

  readonly pointerId: number;
  readonly #start: NativeTouchPoint;
  readonly #nodes: NativeTouchNode[] = [];
  #point: NativeTouchPoint;
  #captor: NativeTouchNode | null = null;
  #presser: NativeTouchNode | null = null;
  #isPressPassed = false;
  #isTap = true;
  #outcome: "undecided" | "drag" | "scroll" = "undecided";

  constructor(point: NativeTouchPoint) {
    this.pointerId = NativeTouchController.readPointerId(point);
    this.#start = point;
    this.#point = point;
  }

  /** The touch that begins with an event. All views get the same one. */
  static open(nativeEvent: object, point: NativeTouchPoint): NativeTouchController {
    const touches =
      NativeTouchController.#touches.get(nativeEvent) ?? new Map<number, NativeTouchController>();
    NativeTouchController.#touches.set(nativeEvent, touches);
    const pointerId = NativeTouchController.readPointerId(point);
    const touch = touches.get(pointerId) ?? new NativeTouchController(point);
    touches.set(pointerId, touch);
    return touch;
  }

  static readPointerId(point: NativeTouchPoint): number {
    return Number(point.identifier ?? 0);
  }

  /** Keeps the containers around a box from handling an event, as `stopPropagation()` does. */
  static stop(nativeEvent: object): void {
    NativeTouchController.#stoppedEvents.add(nativeEvent);
  }

  static isStopped(nativeEvent: object): boolean {
    return NativeTouchController.#stoppedEvents.has(nativeEvent);
  }

  static #resolveDirection(dx: number, dy: number): SwipeDirection {
    if (Math.abs(dx) > Math.abs(dy)) {
      return dx > 0 ? "right" : "left";
    }
    return dy > 0 ? "down" : "up";
  }

  /** Where the finger was last seen. */
  get point(): NativeTouchPoint {
    return this.#point;
  }

  /** Whether the finger drags something, so that its release is no click. */
  get isDrag(): boolean {
    return this.#captor !== null && this.#outcome === "drag";
  }

  /** Whether the finger has stayed about where it was put down. */
  get isTap(): boolean {
    return this.#isTap;
  }

  enter(node: NativeTouchNode): void {
    if (!this.#nodes.includes(node)) {
      this.#nodes.push(node);
      this.#holdArea(node);
    }
  }

  /**
   * Leaves the press to whoever takes it first among the views around. React Native gives a finger
   * to one view alone, so a box that waits for a drag would keep it from the button around the
   * box.
   */
  passPress(): void {
    this.#isPressPassed = true;
  }

  /** Gives a button the press that a box inside of it has passed on, if there is one. */
  takePress(node: NativeTouchNode): boolean {
    if (!this.#isPressPassed) {
      return false;
    }
    this.#isPressPassed = false;
    this.#presser = node;
    return true;
  }

  /** Whether the finger still presses the button that has taken the press. A drag ends it. */
  isPressOf(node: NativeTouchNode): boolean {
    return this.#presser === node;
  }

  /** The views under the finger, from the innermost one outward, as the event of a browser. */
  composedPath(): readonly NativeTouchNode[] {
    return this.#nodes;
  }

  move(point: NativeTouchPoint): void {
    this.#point = point;
    const dx = point.pageX - this.#start.pageX;
    const dy = point.pageY - this.#start.pageY;
    if (Math.hypot(dx, dy) > NativeTouchController.#TAP_DISTANCE_PX) {
      this.#isTap = false;
    }
    if (
      this.#outcome !== "undecided" ||
      Math.max(Math.abs(dx), Math.abs(dy)) < NativeTouchController.#DIRECTION_DISTANCE_PX
    ) {
      return;
    }
    if (this.#scrolls(NativeTouchController.#resolveDirection(dx, dy))) {
      this.#outcome = "scroll";
      this.#captor = null;
      this.#cancel(this.#nodes);
    } else {
      this.#outcome = "drag";
    }
    this.#settle();
  }

  /** Gives the finger to a box: nothing scrolls, and nothing inside of the box hears of it. */
  capture(node: NativeTouchNode): void {
    if (this.#outcome === "scroll" || this.#captor === node) {
      return;
    }
    this.#captor = node;
    this.#cancel(this.#nodes.slice(0, Math.max(0, this.#nodes.indexOf(node))));
    this.#settle();
  }

  release(node: NativeTouchNode): void {
    if (this.#captor === node) {
      this.#captor = null;
      this.#updateAreas();
    }
  }

  isCapturedBy(node: NativeTouchNode): boolean {
    return this.#captor === node;
  }

  /** Whether a box hears of the finger. Only what is around it does after a box has captured it. */
  reaches(node: NativeTouchNode): boolean {
    return this.#captor === null || this.#nodes.indexOf(this.#captor) <= this.#nodes.indexOf(node);
  }

  /**
   * Whether the finger scrolls: when an area under it or around it has more content that way, and
   * no box in between handles such drags itself.
   */
  #scrolls(direction: SwipeDirection): boolean {
    if (this.#captor?.holdsTouch === true) {
      return false;
    }
    const axis = direction === "up" || direction === "down" ? "vertical" : "horizontal";
    for (const node of this.#nodes) {
      if (node.canScroll?.(direction) === true) {
        return true;
      }
      if (TouchActionResolver.claimsAxis(node.touchAction, axis)) {
        return false;
      }
    }
    return false;
  }

  #cancel(nodes: readonly NativeTouchNode[]): void {
    for (const node of nodes) {
      node.cancelTouch?.(this);
    }
  }

  /** Applies what the finger does from now on. */
  #settle(): void {
    if (this.isDrag || this.#outcome === "scroll") {
      this.#presser = null;
    }
    this.#updateAreas();
  }

  #updateAreas(): void {
    for (const node of this.#nodes) {
      this.#holdArea(node);
    }
  }

  /** Keeps an area from scrolling along with a drag, which React Native would let it do. */
  #holdArea(node: NativeTouchNode): void {
    const captor = this.#captor;
    node.hold?.(
      this,
      captor !== null &&
        (this.#outcome === "drag" ||
          captor.holdsTouch === true ||
          TouchActionResolver.claimsAxis(captor.touchAction, node.scrollAxis ?? "vertical")),
    );
  }
}
