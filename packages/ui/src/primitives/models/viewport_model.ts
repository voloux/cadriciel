import { BaseModel } from "@voloux/ui/core";

import type { ViewportSize } from "../types/viewport_size.js";

export class ViewportModel extends BaseModel<ViewportSize> {
  static readonly SERVER_SNAPSHOT: ViewportSize = { width: 0, height: 0 };

  constructor(initialSize?: ViewportSize) {
    super(initialSize ?? ViewportModel.SERVER_SNAPSHOT);
  }

  setSize(width: number, height: number): void {
    this.updateState((prev) =>
      prev.width === width && prev.height === height ? prev : { width, height },
    );
  }
}
