import { useVolouxContext } from "./use-voloux-context.js";

import type { CompiledTokenSet } from "@voloux/ui/tokens";

export function useVolouxTokens(): CompiledTokenSet {
  return useVolouxContext().tokens;
}
