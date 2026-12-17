import { useEffect, useMemo } from "react";

import { VolouxProvider } from "@voloux/ui";
import { useMvcController } from "@voloux/ui/core";

import { useStorybookConfigStore } from "../../../hooks/use_storybook_config_store.js";
import { VolouxConfigStudio } from "../../voloux-config-studio/index.js";
import { StoryStageController } from "../controllers/story_stage_controller.js";
import { StageCanvas } from "./StageCanvas.js";

import type { ReactElement } from "react";

import type { StorybookToolbarValues } from "../../../types/storybook_toolbar_values.js";
import type { StoryStageProps } from "../types/story_stage_props.js";
import type { StoryStageState } from "../types/story_stage_state.js";

export function StoryStage({
  preset,
  scheme,
  contrast,
  density,
  direction,
  motionProfile,
  backdrop,
  viewMode = "story",
  fullWidth = false,
  children,
}: StoryStageProps): ReactElement {
  const snapshot = useStorybookConfigStore();

  const toolbarValues: StorybookToolbarValues = useMemo(
    () => ({ preset, scheme, contrast, density, direction, motionProfile, backdrop }),
    [preset, scheme, contrast, density, direction, motionProfile, backdrop],
  );

  const [state, controller] = useMvcController<StoryStageState, StoryStageController>(
    () => new StoryStageController(snapshot, toolbarValues),
    (instance) => {
      instance.syncExternal(snapshot, toolbarValues);
    },
  );

  useEffect(() => {
    controller.syncToolbarToStore(toolbarValues);
  }, [controller, toolbarValues]);

  return (
    <VolouxProvider config={state.activeConfig}>
      <StageCanvas
        effectiveBackdrop={state.effectiveBackdrop}
        direction={state.direction}
        viewMode={viewMode}
        fullWidth={fullWidth}
      >
        {children}
      </StageCanvas>
      {viewMode === "story" ? (
        <VolouxConfigStudio
          controls={state.controls}
          config={state.activeConfig}
          backdrop={state.backdropPreference}
          onChangeControls={(next) => {
            controller.handleChangeControls(next);
          }}
          onChangeBackdrop={(nextBackdrop) => {
            controller.handleChangeBackdrop(nextBackdrop);
          }}
          onApplyJsonConfig={(nextConfig) => {
            controller.handleApplyJsonConfig(nextConfig);
          }}
          onResetPreset={() => {
            controller.handleResetPreset(toolbarValues);
          }}
        />
      ) : undefined}
    </VolouxProvider>
  );
}
