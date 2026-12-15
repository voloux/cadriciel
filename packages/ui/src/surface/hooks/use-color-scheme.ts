import { useVolouxContext } from "./use-voloux-context.js";

export function useColorScheme(): "light" | "dark" {
  return useVolouxContext().scheme;
}
