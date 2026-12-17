import { useContext } from "react";

import { TokenCompilerController } from "@voloux/ui/tokens";

import { ConcentricRadiusContext } from "../../context/concentric_radius_context.js";
import { useVolouxConfig } from "../use-voloux-config/index.js";

export function useConcentricRadius(padding?: number): number | null {
  const parentRadius = useContext(ConcentricRadiusContext);
  const config = useVolouxConfig();
  if (parentRadius === null) {
    return null;
  }
  return TokenCompilerController.computeConcentricRadius(
    parentRadius,
    padding ?? 0,
    config.geometry.concentricRadius,
    config.geometry.concentricRadiusFloor,
  );
}
