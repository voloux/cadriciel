import { BaseController } from "@voloux/ui/core";

import { StorybookConfigController } from "../../../controllers/storybook_config_controller.js";
import { StoryStageModel } from "../models/story_stage_model.js";

import type { VolouxConfig } from "@voloux/ui/config";

import type { FlatConfigControls } from "../../../types/flat_config_controls.js";
import type { StorybookBackdropMode } from "../../../types/storybook_backdrop_mode.js";
import type { StorybookConfigSnapshot } from "../../../types/storybook_config_snapshot.js";
import type { StorybookToolbarValues } from "../../../types/storybook_toolbar_values.js";
import type { StoryStageState } from "../types/story_stage_state.js";

export class StoryStageController extends BaseController<StoryStageState, StoryStageModel> {
  readonly #storeController: StorybookConfigController;

  constructor(
    snapshot: StorybookConfigSnapshot,
    toolbarValues: StorybookToolbarValues,
    storeController: StorybookConfigController = StorybookConfigController.getShared(),
  ) {
    super(new StoryStageModel(snapshot, toolbarValues));
    this.#storeController = storeController;
  }

  syncExternal(snapshot: StorybookConfigSnapshot, toolbarValues: StorybookToolbarValues): void {
    this.model.syncExternal(snapshot, toolbarValues);
  }

  syncToolbarToStore(toolbarValues: StorybookToolbarValues): void {
    this.#storeController.syncToolbar(toolbarValues);
  }

  handleChangeControls(next: FlatConfigControls): void {
    this.#storeController.setControls(next);
  }

  handleChangeBackdrop(nextBackdrop: StorybookBackdropMode): void {
    this.#storeController.setBackdropPreference(nextBackdrop);
  }

  handleApplyJsonConfig(nextConfig: VolouxConfig): void {
    this.#storeController.applyJsonConfig(nextConfig);
  }

  handleResetPreset(toolbarValues: StorybookToolbarValues): void {
    this.#storeController.resetToToolbar(toolbarValues);
  }
}
