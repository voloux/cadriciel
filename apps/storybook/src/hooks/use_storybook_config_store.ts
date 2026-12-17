import { useCallback, useSyncExternalStore } from "react";

import { StorybookConfigController } from "../controllers/storybook_config_controller.js";

import type { StorybookConfigSnapshot } from "../types/storybook_config_snapshot.js";

export function useStorybookConfigStore(): StorybookConfigSnapshot {
  const controller = StorybookConfigController.getShared();
  const subscribe = useCallback(
    (listener: () => void): (() => void) => controller.subscribe(listener),
    [controller],
  );
  const getSnapshot = useCallback(
    (): StorybookConfigSnapshot => controller.getSnapshot(),
    [controller],
  );
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
