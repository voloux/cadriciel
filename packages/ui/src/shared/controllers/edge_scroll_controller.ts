import { GesturePhysicsController, NodeBoundsReader } from "@voloux/ui/core";

import { DomInteractionController } from "./dom_interaction_controller.js";

import type { CartesianPoint } from "@voloux/ui/core";

import type { EdgeScrollOptions } from "../types/edge_scroll_options.js";

/**
 * Scrolls an area for as long as a dragged item is held near one of its edges. React Native can do
 * so from version 0.82 on.
 */
export class EdgeScrollController {
  static readonly #ZERO: CartesianPoint = { x: 0, y: 0 };

  /** The speed is meant for 60 frames per second, and many screens draw more. */
  static readonly #FRAME_MS = 1000 / 60;

  #area: unknown = null;
  #start = EdgeScrollController.#ZERO;
  #least = EdgeScrollController.#ZERO;
  #most = EdgeScrollController.#ZERO;
  #options: EdgeScrollOptions | null = null;
  #frame: number | null = null;
  #lastFrameMs: number | null = null;

  /** A box that scrolls on React Native is a view around a scroll view. */
  static #findScroller(node: unknown): unknown {
    if (typeof node !== "object" || node === null || "scrollTo" in node) {
      return node;
    }
    const child: unknown = Reflect.get(node, "firstElementChild");
    return typeof child === "object" && child !== null && "scrollTo" in child ? child : node;
  }

  /**
   * Call this when a drag begins. The area scrolls as far as its content reaches now, because an
   * item that is dragged over its end would make it longer and longer.
   */
  begin(node: unknown, isRtl: boolean): void {
    this.end();
    const area = EdgeScrollController.#findScroller(node);
    this.#area = area;
    this.#start = DomInteractionController.readScrollOffset(area);
    const range = DomInteractionController.readScrollRange(area);
    // Browsers count to the left from zero when the content starts on the right.
    const isMirrored = isRtl && DomInteractionController.isHtmlElement(area);
    this.#least = { x: isMirrored ? -range.x : 0, y: 0 };
    this.#most = { x: isMirrored ? 0 : range.x, y: range.y };
  }

  /** How far the area was scrolled since the drag began. The item has to go as far as well. */
  readDistance(): CartesianPoint {
    const { x, y } = DomInteractionController.readScrollOffset(this.#area);
    return { x: x - this.#start.x, y: y - this.#start.y };
  }

  /** Call this whenever the pointer moves. The area goes on scrolling while it is held still. */
  follow(options: EdgeScrollOptions): void {
    this.#options = options;
    if (this.#frame === null && this.#computeSpeed(options) !== 0) {
      this.#requestFrame();
    }
  }

  end(): void {
    if (this.#frame !== null && "cancelAnimationFrame" in globalThis) {
      globalThis.cancelAnimationFrame(this.#frame);
    }
    this.#area = null;
    this.#options = null;
    this.#frame = null;
    this.#lastFrameMs = null;
  }

  #requestFrame(): void {
    if ("requestAnimationFrame" in globalThis) {
      this.#frame = globalThis.requestAnimationFrame((timeMs) => {
        this.#frame = null;
        this.#scroll(timeMs);
      });
    }
  }

  #scroll(timeMs: number): void {
    const options = this.#options;
    const frames =
      this.#lastFrameMs === null
        ? 1
        : Math.min(4, (timeMs - this.#lastFrameMs) / EdgeScrollController.#FRAME_MS);
    this.#lastFrameMs = null;
    if (options === null) {
      return;
    }
    const speed = this.#computeSpeed(options);
    const step = Math.sign(speed) * Math.max(1, Math.round(Math.abs(speed) * frames));
    const { axis } = options;
    const offset = DomInteractionController.readScrollOffset(this.#area);
    const target = Math.min(this.#most[axis], Math.max(this.#least[axis], offset[axis] + step));
    // Offsets have fractions on some screens, so the end is not always met exactly.
    if (speed === 0 || Math.abs(target - offset[axis]) < 1) {
      return;
    }
    DomInteractionController.scrollToPoint(this.#area, { ...offset, [axis]: target });
    this.#lastFrameMs = timeMs;
    this.#requestFrame();
    options.onScroll();
  }

  /** Counts from the edges in sight, as the area can reach out of the window. */
  #computeSpeed({ axis, edgePx, pointerPos }: EdgeScrollOptions): number {
    const bounds = NodeBoundsReader.read(this.#area);
    if (bounds === null) {
      return 0;
    }
    const isAcross = axis === "x";
    const view = DomInteractionController.getHostDocument(this.#area)?.defaultView;
    const windowEnd = isAcross ? view?.innerWidth : view?.innerHeight;
    const end = isAcross ? bounds.right : bounds.bottom;
    return GesturePhysicsController.computeEdgeAutoscroll({
      pointerPos,
      containerStart: Math.max(0, isAcross ? bounds.left : bounds.top),
      containerEnd: Math.min(end, windowEnd ?? end),
      edgePx,
    });
  }
}
