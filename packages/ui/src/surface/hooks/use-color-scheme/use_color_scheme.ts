import { useVolouxContext } from "../use-voloux-context/index.js";

export function useColorScheme(): "light" | "dark" {
  return useVolouxContext().scheme;
}
