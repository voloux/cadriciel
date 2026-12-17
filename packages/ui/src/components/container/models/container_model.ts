import { PresentationModel } from "@voloux/ui/core";

import type { ContainerOptions } from "../types/container_options.js";
import type { ContainerState } from "../types/container_state.js";

export class ContainerModel extends PresentationModel<ContainerState> {
  constructor(options?: ContainerOptions) {
    super(
      ContainerModel.resolveState(
        options ?? {
          configSafeArea: "none",
          systemReducedMotion: false,
          configReducedMotion: "system",
          durationScale: 1,
        },
      ),
    );
  }

  static resolveState(options: ContainerOptions): ContainerState {
    const useSafeArea = options.safeArea ?? options.configSafeArea === "auto";
    const reducedMotion =
      options.systemReducedMotion ||
      options.configReducedMotion === "instant" ||
      options.durationScale <= 0;

    return { ready: true, useSafeArea, reducedMotion };
  }

  syncOptions(options: ContainerOptions): void {
    const next = ContainerModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (
        prev.ready === next.ready &&
        prev.useSafeArea === next.useSafeArea &&
        prev.reducedMotion === next.reducedMotion
      ) {
        return prev;
      }
      return next;
    });
  }
}
