import { useBreakpoint, useVolouxConfig } from "@voloux/ui/surface";

export function useAdaptivePresentation(): "web-style" | "native-style" {
  const config = useVolouxConfig();
  const breakpoint = useBreakpoint();
  const presentation = config.layout.adaptivePresentation;

  if (presentation === "native-style") {
    return "native-style";
  }
  if (presentation === "auto" && breakpoint.isBelow("sm")) {
    return "native-style";
  }
  return "web-style";
}
