import { useReducedMotion as useWebReducedMotion } from "./use_reduced_motion.web.js";

import type { ReducedMotionOptions } from "../../types/reduced_motion_options.js";

export function useReducedMotion(options: ReducedMotionOptions = {}): boolean {
  return useWebReducedMotion(options);
}
