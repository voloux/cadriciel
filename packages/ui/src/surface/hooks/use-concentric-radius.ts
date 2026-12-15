import { useContext } from "react";

import { computeConcentricRadius } from "@voloux/ui/tokens";

import { ConcentricRadiusContext } from "../context/concentric-radius-context.js";
import { useVolouxConfig } from "./use-voloux-config.js";

export function useConcentricRadius(padding?: number): number | null {
  const parentRadius = useContext(ConcentricRadiusContext);
  const config = useVolouxConfig();
  if (parentRadius === null) {
    return null;
  }
  return computeConcentricRadius(parentRadius, padding ?? 0, config.geometry.concentricRadius);
}
