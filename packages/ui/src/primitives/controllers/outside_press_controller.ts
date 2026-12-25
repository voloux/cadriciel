import { BaseController, BrowserNodeGuard } from "@voloux/ui/core";

import { OutsidePressModel } from "../models/outside_press_model.js";

import type { RefObject } from "react";

import type { OutsidePressState } from "../types/outside_press_state.js";

export class OutsidePressController extends BaseController<OutsidePressState, OutsidePressModel> {
  constructor(enabled = true) {
    super(new OutsidePressModel(enabled));
  }

  static getEventPath(event: Event): readonly unknown[] {
    const composedPathFn: unknown = Reflect.get(event, "composedPath");
    if (typeof composedPathFn === "function") {
      const path: unknown = Reflect.apply(composedPathFn, event, []);
      if (Array.isArray(path) && path.length > 0) {
        return path;
      }
    }
    return event.target !== null ? [event.target] : [];
  }

  /** The focused element, followed by the ones focused inside its open shadow roots. */
  static getActiveElementPath(hostDocument: Document): readonly unknown[] {
    const path: unknown[] = [];
    let active: unknown = hostDocument.activeElement;
    while (typeof active === "object" && active !== null) {
      path.push(active);
      const shadowRoot: unknown = Reflect.get(active, "shadowRoot");
      active =
        typeof shadowRoot === "object" && shadowRoot !== null
          ? Reflect.get(shadowRoot, "activeElement")
          : null;
    }
    return path;
  }

  static isPathInsideRefs(
    path: readonly unknown[],
    ref: RefObject<unknown> | ReadonlyArray<RefObject<unknown>>,
  ): { readonly inside: boolean; readonly hasMountedNode: boolean } {
    const refs: ReadonlyArray<RefObject<unknown>> = Array.isArray(ref) ? ref : [ref];
    let hasMountedNode = false;

    for (const item of refs) {
      const container = item.current;
      if (BrowserNodeGuard.isNode(container)) {
        hasMountedNode = true;
        for (const pathItem of path) {
          if (BrowserNodeGuard.isNode(pathItem) && container.contains(pathItem)) {
            return { inside: true, hasMountedNode: true };
          }
        }
      }
    }

    return { inside: false, hasMountedNode };
  }

  static shouldDismissForEvent(
    event: Event,
    ref: RefObject<unknown> | ReadonlyArray<RefObject<unknown>>,
  ): boolean {
    const path = OutsidePressController.getEventPath(event);
    if (path.length === 0) {
      return false;
    }
    const { inside, hasMountedNode } = OutsidePressController.isPathInsideRefs(path, ref);
    return hasMountedNode && !inside;
  }

  static shouldDismissForTarget(
    target: unknown,
    ref: RefObject<unknown> | ReadonlyArray<RefObject<unknown>>,
  ): boolean {
    if (!BrowserNodeGuard.isNode(target)) {
      return false;
    }
    const { inside, hasMountedNode } = OutsidePressController.isPathInsideRefs([target], ref);
    return hasMountedNode && !inside;
  }

  syncEnabled(enabled: boolean): void {
    this.model.setEnabled(enabled);
  }

  isEnabled(): boolean {
    return this.model.getState().enabled;
  }
}
