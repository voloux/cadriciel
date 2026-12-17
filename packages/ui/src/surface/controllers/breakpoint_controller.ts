import { defaultBreakpoints } from "@voloux/ui/config";
import { BaseController } from "@voloux/ui/core";

import { BreakpointModel } from "../models/breakpoint_model.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";

import type { BreakpointState } from "../types/breakpoint_state.js";

export class BreakpointController extends BaseController<BreakpointState, BreakpointModel> {
  constructor(modelOrState?: BreakpointModel | BreakpointState) {
    if (modelOrState instanceof BreakpointModel) {
      super(modelOrState);
      return;
    }
    super(new BreakpointModel(modelOrState ?? BreakpointModel.createState(0, defaultBreakpoints)));
  }

  static resolve(
    width: number,
    breakpoints: ResolvedVolouxConfig["layout"]["breakpoints"],
  ): BreakpointState {
    return BreakpointModel.createState(width, breakpoints);
  }

  static subscribeWindowResize(callback: () => void): () => void {
    if (!("window" in globalThis) || typeof globalThis.window.addEventListener !== "function") {
      return (): void => {
        // No-op when window is unavailable
      };
    }
    globalThis.window.addEventListener("resize", callback);
    return (): void => {
      globalThis.window.removeEventListener("resize", callback);
    };
  }

  static getWindowWidthSnapshot(): number {
    if (!("window" in globalThis) || typeof globalThis.window.innerWidth !== "number") {
      return 0;
    }
    return globalThis.window.innerWidth;
  }

  static getServerWidthSnapshot(): number {
    return 0;
  }

  resolve(
    width: number,
    breakpoints: ResolvedVolouxConfig["layout"]["breakpoints"],
  ): BreakpointState {
    const next = BreakpointController.resolve(width, breakpoints);
    this.model.setBreakpointState(next);
    return next;
  }
}
