import { useReducedMotion as useWebReducedMotion } from "./use_reduced_motion.web.js";

export function useReducedMotion(): boolean {
  return useWebReducedMotion();
}
