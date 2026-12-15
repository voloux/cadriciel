import { useSyncExternalStore } from "react";

import { storybookConfigStore } from "../utils/storybook-config-store.js";

import type { StorybookConfigSnapshot } from "../types/storybook-config-snapshot.js";

export function useStorybookConfigStore(): StorybookConfigSnapshot {
  const store = storybookConfigStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
