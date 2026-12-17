import { useVolouxContext } from "../use-voloux-context/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";

export function useVolouxConfig(): ResolvedVolouxConfig {
  return useVolouxContext().config;
}
