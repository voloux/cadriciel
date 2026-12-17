import { useSyncExternalStore } from "react";

import { useBreakpoint, useVolouxConfig } from "@voloux/ui/surface";

import { AdaptivePresentationController } from "../../shared/controllers/adaptive_presentation_controller.js";

import type { RuntimePlatformKind } from "@voloux/ui/core";

import type { AdaptivePresentationMode } from "../../shared/types/adaptive_presentation_mode.js";

export function useAdaptivePresentation(): AdaptivePresentationMode {
  const config = useVolouxConfig();
  const breakpoint = useBreakpoint();
  const platformKind = useSyncExternalStore<RuntimePlatformKind>(
    AdaptivePresentationController.subscribeNoop,
    AdaptivePresentationController.getClientPlatformKindSnapshot,
    AdaptivePresentationController.getServerPlatformKindSnapshot,
  );

  return AdaptivePresentationController.resolve({
    adaptivePresentation: config.layout.adaptivePresentation,
    isBelowSmallBreakpoint: breakpoint.isBelow("sm"),
    platformKind,
  });
}
