import { useContext } from "react";

import { VolouxContext } from "../../context/voloux_context.js";

import type { VolouxContextValue } from "../../types/voloux_context_value.js";

export function useVolouxContext(): VolouxContextValue {
  const ctx = useContext(VolouxContext);
  if (ctx === null) {
    throw new Error("useVolouxContext must be used inside a <VolouxProvider>.");
  }
  return ctx;
}
