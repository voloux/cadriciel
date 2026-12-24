import { PresentationModel } from "@voloux/ui/core";

import { resolveSurfacePadding } from "../utils/resolve_surface_padding.js";
import { resolveSurfaceRadius } from "../utils/resolve_surface_radius.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { SurfaceOptions } from "../types/surface_options.js";
import type { SurfaceState } from "../types/surface_state.js";

export class SurfaceModel extends PresentationModel<SurfaceState> {
  constructor(options?: SurfaceOptions) {
    super(
      options !== undefined
        ? SurfaceModel.resolveState(options)
        : {
            ready: true,
            resolvedPadding: undefined,
            resolvedRadius: undefined,
            nonInteractiveState: undefined,
          },
    );
  }

  static resolveNonInteractiveState(options: {
    readonly state?: SurfaceInteractionState | undefined;
    readonly disabled?: boolean | undefined;
    readonly loading?: boolean | undefined;
    readonly invalid?: boolean | undefined;
    readonly selected?: boolean | undefined;
  }): SurfaceInteractionState | undefined {
    if (options.state !== undefined) {
      return options.state;
    }
    if (options.disabled === true) {
      return "disabled";
    }
    if (options.loading === true) {
      return "loading";
    }
    if (options.invalid === true) {
      return "invalid";
    }
    if (options.selected === true) {
      return "selected";
    }
    return undefined;
  }

  static resolveState(options: SurfaceOptions): SurfaceState {
    const resolvedPadding = resolveSurfacePadding(options.padding, options.tokens);
    return {
      ready: true,
      resolvedPadding,
      resolvedRadius: resolveSurfaceRadius(
        options.radius,
        options.tokens,
        options.concentricRadius,
        resolvedPadding,
      ),
      nonInteractiveState: SurfaceModel.resolveNonInteractiveState(options),
    };
  }

  syncOptions(options: SurfaceOptions): void {
    const next = SurfaceModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (
        prev.ready === next.ready &&
        prev.resolvedPadding === next.resolvedPadding &&
        prev.resolvedRadius === next.resolvedRadius &&
        prev.nonInteractiveState === next.nonInteractiveState
      ) {
        return prev;
      }
      return next;
    });
  }
}
