import { PresentationModel } from "@voloux/ui/core";

import type { StackOptions } from "../types/stack_options.js";
import type { StackState } from "../types/stack_state.js";

export class StackModel extends PresentationModel<StackState> {
  constructor(options?: StackOptions) {
    super(
      StackModel.resolveState(
        options ?? {
          configDirection: "auto",
          systemReducedMotion: false,
          configReducedMotion: "respect",
          durationScale: 1,
        },
      ),
    );
  }

  static resolveState(options: StackOptions): StackState {
    const resolvedDir = options.dir ?? options.configDirection;
    const writingDirection: "ltr" | "rtl" = resolvedDir === "rtl" ? "rtl" : "ltr";
    // The config default "auto" means "follow the document". Writing it out as dir="auto"
    // would make the browser pick each stack's direction from its first strong character,
    // flipping layouts that merely start with text in another script.
    const dirAttribute = options.dir ?? (resolvedDir === "auto" ? undefined : resolvedDir);
    const reducedMotion =
      options.systemReducedMotion ||
      options.configReducedMotion === "instant" ||
      options.durationScale <= 0;

    return { ready: true, writingDirection, dirAttribute, reducedMotion };
  }

  syncOptions(options: StackOptions): void {
    const next = StackModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (
        prev.ready === next.ready &&
        prev.writingDirection === next.writingDirection &&
        prev.dirAttribute === next.dirAttribute &&
        prev.reducedMotion === next.reducedMotion
      ) {
        return prev;
      }
      return next;
    });
  }
}
