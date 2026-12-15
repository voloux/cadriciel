import { useVolouxContext } from "./use-voloux-context.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";

export function useVolouxConfig(): ResolvedVolouxConfig {
  return useVolouxContext().config;
}
