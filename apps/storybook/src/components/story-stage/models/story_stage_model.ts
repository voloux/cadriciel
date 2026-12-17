import { BaseModel } from "@voloux/ui/core";

import { StorybookConfigModel } from "../../../models/storybook_config_model.js";

import type { VolouxConfig } from "@voloux/ui/config";

import type { StorybookBackdropMode } from "../../../types/storybook_backdrop_mode.js";
import type { StorybookConfigSnapshot } from "../../../types/storybook_config_snapshot.js";
import type { StorybookToolbarValues } from "../../../types/storybook_toolbar_values.js";
import type { StoryStageState } from "../types/story_stage_state.js";

export class StoryStageModel extends BaseModel<StoryStageState> {
  #lastSnapshotControls: StorybookConfigSnapshot["controls"] = undefined;
  #lastBackdropPreference: StorybookBackdropMode = "auto";
  #lastToolbarSignature = "";

  constructor(snapshot: StorybookConfigSnapshot, toolbarValues: StorybookToolbarValues) {
    super(StoryStageModel.deriveState(snapshot, toolbarValues));
    this.#lastSnapshotControls = snapshot.controls;
    this.#lastBackdropPreference = snapshot.backdropPreference;
    this.#lastToolbarSignature = StorybookConfigModel.buildToolbarSignature(toolbarValues);
  }

  static resolveEffectiveBackdrop(
    activeConfig: VolouxConfig,
    backdropPreference: StorybookBackdropMode,
  ): "canvas" | "ambient-mesh" {
    if (backdropPreference === "auto") {
      const isTranslucent =
        activeConfig.preset === "liquid-glass" ||
        activeConfig.preset === "frosted-acrylic" ||
        activeConfig.surface?.material === "liquid-glass" ||
        activeConfig.surface?.material === "frosted";
      return isTranslucent ? "ambient-mesh" : "canvas";
    }
    return backdropPreference;
  }

  static deriveState(
    snapshot: StorybookConfigSnapshot,
    toolbarValues: StorybookToolbarValues,
  ): StoryStageState {
    const controls = snapshot.controls ?? StorybookConfigModel.buildToolbarControls(toolbarValues);
    const backdropPreference = snapshot.backdropPreference;
    const activeConfig = StorybookConfigModel.fromFlatControls(controls);
    const effectiveBackdrop = StoryStageModel.resolveEffectiveBackdrop(
      activeConfig,
      backdropPreference,
    );
    return {
      controls,
      backdropPreference,
      activeConfig,
      effectiveBackdrop,
      direction: controls.direction,
    };
  }

  syncExternal(snapshot: StorybookConfigSnapshot, toolbarValues: StorybookToolbarValues): void {
    const toolbarSignature = StorybookConfigModel.buildToolbarSignature(toolbarValues);
    if (
      Object.is(this.#lastSnapshotControls, snapshot.controls) &&
      this.#lastBackdropPreference === snapshot.backdropPreference &&
      this.#lastToolbarSignature === toolbarSignature
    ) {
      return;
    }
    this.#lastSnapshotControls = snapshot.controls;
    this.#lastBackdropPreference = snapshot.backdropPreference;
    this.#lastToolbarSignature = toolbarSignature;
    const nextState = StoryStageModel.deriveState(snapshot, toolbarValues);
    this.syncStateSilent(() => nextState);
  }
}
