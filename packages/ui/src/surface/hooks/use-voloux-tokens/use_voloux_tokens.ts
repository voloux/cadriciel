import { useVolouxContext } from "../use-voloux-context/index.js";

import type { CompiledTokenSet } from "@voloux/ui/tokens";

export function useVolouxTokens(): CompiledTokenSet {
  return useVolouxContext().tokens;
}
