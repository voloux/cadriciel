import { BaseController } from "../../mvc/index.js";
import { InteractionModel } from "../models/interaction_model.js";

import type { InteractionEvent } from "../types/interaction_event.js";
import type { InteractionOptions } from "../types/interaction_options.js";
import type { InteractionState } from "../types/interaction_state.js";
import type { InteractionSurfaceState } from "../types/interaction_surface_state.js";

export class InteractionController extends BaseController<InteractionState, InteractionModel> {
  constructor(modelOrOptions?: InteractionModel | InteractionOptions) {
    super(
      modelOrOptions instanceof InteractionModel
        ? modelOrOptions
        : new InteractionModel(modelOrOptions),
    );
  }

  static deriveSurfaceState(
    disabled: boolean,
    loading: boolean,
    pressed: boolean,
    focused: boolean,
    hovered: boolean,
  ): InteractionSurfaceState {
    if (disabled) {
      return "disabled";
    }
    if (loading) {
      return "loading";
    }
    if (pressed) {
      return "press";
    }
    if (focused) {
      return "focus";
    }
    if (hovered) {
      return "hover";
    }
    return "rest";
  }

  deriveSurfaceState(
    disabled: boolean,
    loading: boolean,
    pressed: boolean,
    focused: boolean,
    hovered: boolean,
  ): InteractionSurfaceState {
    return InteractionController.deriveSurfaceState(disabled, loading, pressed, focused, hovered);
  }

  send(event: InteractionEvent): InteractionState {
    return this.model.send(event);
  }

  override subscribe(listener: (state: Readonly<InteractionState>) => void): () => void {
    return this.model.subscribe(() => {
      listener(this.model.getState());
    });
  }
}
