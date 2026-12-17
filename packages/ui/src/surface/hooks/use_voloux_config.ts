import { useVolouxContext } from "./use_voloux_context.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";

export function useVolouxConfig(): ResolvedVolouxConfig {
  return useVolouxContext().config;
}
