import { PresentationController } from "@voloux/ui/core";

import { SkeletonModel } from "../models/skeleton_model.js";

import type { SkeletonLine } from "../types/skeleton_line.js";
import type { SkeletonOptions } from "../types/skeleton_options.js";
import type { SkeletonState } from "../types/skeleton_state.js";

export class SkeletonController extends PresentationController<SkeletonState, SkeletonModel> {
  static readonly #NATURAL_LINE_WIDTHS: readonly string[] = ["100%", "92%", "96%", "68%"];

  constructor(modelOrOptions?: SkeletonModel | SkeletonOptions) {
    super(
      modelOrOptions instanceof SkeletonModel ? modelOrOptions : new SkeletonModel(modelOrOptions),
    );
  }

  static buildLineDescriptors(
    lineCount: number,
    width: number | string | undefined,
  ): readonly SkeletonLine[] {
    const rows: SkeletonLine[] = [];
    for (let index = 0; index < lineCount; index += 1) {
      let resolvedWidth: number | string;
      if (lineCount === 1) {
        resolvedWidth = width ?? "100%";
      } else if (index === lineCount - 1) {
        resolvedWidth = "68%";
      } else {
        resolvedWidth = SkeletonController.#NATURAL_LINE_WIDTHS[index % 3] ?? "100%";
      }
      rows.push({ key: `skeleton-line-${String(index + 1)}`, width: resolvedWidth });
    }
    return rows;
  }

  syncOptions(options: SkeletonOptions): void {
    this.model.syncOptions(options);
  }
}
