import { BaseController } from "@voloux/ui/core";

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

  static isPathInsideRefs(
    path: readonly unknown[],
    ref: RefObject<unknown> | ReadonlyArray<RefObject<unknown>>,
  ): { readonly inside: boolean; readonly hasMountedNode: boolean } {
    const nodeCtor: unknown = Reflect.get(globalThis, "Node");
    const refs: ReadonlyArray<RefObject<unknown>> = Array.isArray(ref) ? ref : [ref];
    let hasMountedNode = false;

    for (const item of refs) {
      const container = item.current;
      if (
        typeof nodeCtor === "function" &&
        container instanceof nodeCtor &&
        "contains" in container
      ) {
        hasMountedNode = true;
        const containsFn: unknown = Reflect.get(container, "contains");
        for (const pathItem of path) {
          if (pathItem === container) {
            return { inside: true, hasMountedNode: true };
          }
          if (
            pathItem instanceof nodeCtor &&
            typeof containsFn === "function" &&
            Reflect.apply(containsFn, container, [pathItem]) === true
          ) {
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
    const nodeCtor: unknown = Reflect.get(globalThis, "Node");
    if (typeof nodeCtor !== "function" || !(target instanceof nodeCtor)) {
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
