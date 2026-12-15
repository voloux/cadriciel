import type { PrimitiveStyle } from "@voloux/primitives";
import type { CompiledTokenSet } from "@voloux/tokens";

import type { CodeLineItem } from "../types/code-line-item.js";

export function resolveCodeLineStyle(
  tokens: CompiledTokenSet,
  scheme: "light" | "dark",
  kind: CodeLineItem["kind"],
): { readonly rowStyle: PrimitiveStyle; readonly marker: string; readonly markerColor: string } {
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const padX = tokens.spacing["3"] ?? 12;

  if (kind === "added") {
    return {
      rowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "flex-start",
        paddingInline: padX,
        backgroundColor: schemeTokens.ramps.success.step3,
        borderWidth: 0,
        borderLeftWidth: 2,
        borderLeftColor: schemeTokens.ramps.success.step9,
        borderStyle: "solid",
      },
      marker: "+",
      markerColor: schemeTokens.ramps.success.step11,
    };
  }

  if (kind === "removed") {
    return {
      rowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "flex-start",
        paddingInline: padX,
        backgroundColor: schemeTokens.ramps.danger.step3,
        borderWidth: 0,
        borderLeftWidth: 2,
        borderLeftColor: schemeTokens.ramps.danger.step9,
        borderStyle: "solid",
      },
      marker: "-",
      markerColor: schemeTokens.ramps.danger.step11,
    };
  }

  if (kind === "highlight") {
    return {
      rowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "flex-start",
        paddingInline: padX,
        backgroundColor: schemeTokens.ramps.brand.step3,
        borderWidth: 0,
        borderLeftWidth: 2,
        borderLeftColor: schemeTokens.ramps.brand.step9,
        borderStyle: "solid",
      },
      marker: " ",
      markerColor: schemeTokens.ramps.brand.step11,
    };
  }

  return {
    rowStyle: {
      display: "flex",
      flexDirection: "row",
      alignItems: "flex-start",
      paddingInline: padX,
      borderWidth: 0,
      borderLeftWidth: 2,
      borderLeftColor: "transparent",
      borderStyle: "solid",
    },
    marker: " ",
    markerColor: schemeTokens.foregroundMuted,
  };
}
