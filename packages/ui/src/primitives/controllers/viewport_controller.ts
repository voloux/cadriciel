import { BaseController } from "@voloux/ui/core";

import { ViewportModel } from "../models/viewport_model.js";

import type { ViewportSize } from "../types/viewport_size.js";

export class ViewportController extends BaseController<ViewportSize, ViewportModel> {
  static readonly SERVER_SNAPSHOT: ViewportSize = ViewportModel.SERVER_SNAPSHOT;
  static #cachedDomSnapshot: ViewportSize = ViewportModel.SERVER_SNAPSHOT;

  constructor(initialSize?: ViewportSize) {
    super(new ViewportModel(initialSize));
  }

  static getServerSnapshot(): ViewportSize {
    return ViewportController.SERVER_SNAPSHOT;
  }

  static getDomClientSnapshot(): ViewportSize {
    const win: unknown = Reflect.get(globalThis, "window");
    if (typeof win !== "object" || win === null) {
      return ViewportController.SERVER_SNAPSHOT;
    }
    const rawWidth: unknown = Reflect.get(win, "innerWidth");
    const rawHeight: unknown = Reflect.get(win, "innerHeight");
    const width = typeof rawWidth === "number" ? rawWidth : 0;
    const height = typeof rawHeight === "number" ? rawHeight : 0;
    if (
      ViewportController.#cachedDomSnapshot.width === width &&
      ViewportController.#cachedDomSnapshot.height === height
    ) {
      return ViewportController.#cachedDomSnapshot;
    }
    ViewportController.#cachedDomSnapshot = { width, height };
    return ViewportController.#cachedDomSnapshot;
  }

  setSize(width: number, height: number): void {
    this.model.setSize(width, height);
  }
}
