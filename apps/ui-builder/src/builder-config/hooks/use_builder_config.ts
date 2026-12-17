"use client";

import { useMvcController } from "@voloux/ui/core";

import { BuilderConfigController } from "../controllers/builder_config_controller.ts";

import type { BuilderConfigState } from "../types/builder_config_state.ts";

export function useBuilderConfig(): readonly [
  Readonly<BuilderConfigState>,
  BuilderConfigController,
] {
  return useMvcController<BuilderConfigState, BuilderConfigController>(
    () => new BuilderConfigController(),
  );
}
