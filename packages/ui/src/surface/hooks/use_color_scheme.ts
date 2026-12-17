import { useVolouxContext } from "./use_voloux_context.js";

export function useColorScheme(): "light" | "dark" {
  return useVolouxContext().scheme;
}
