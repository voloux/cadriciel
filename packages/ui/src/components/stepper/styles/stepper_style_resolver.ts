import { FontWeightStyleResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { StepperStatus } from "../types/stepper_status.js";

export class StepperStyleResolver {
  static readonly stepBadgeSize = 28;

  static resolveBadgeTone(status: StepperStatus): "brand" | "danger" | "neutral" {
    if (status === "error") {
      return "danger";
    }
    if (status === "completed" || status === "active") {
      return "brand";
    }
    return "neutral";
  }

  static resolveBadgeEmphasis(status: StepperStatus): "solid" | "soft" | "outline" {
    if (status === "completed" || status === "error") {
      return "solid";
    }
    if (status === "active") {
      return "soft";
    }
    return "outline";
  }

  static resolveLabelColor(
    status: StepperStatus,
    dangerColor: string,
    mutedColor: string,
    foregroundColor: string,
  ): string {
    if (status === "error") {
      return dangerColor;
    }
    if (status === "upcoming") {
      return mutedColor;
    }
    return foregroundColor;
  }

  static resolveListStyle(options: {
    readonly isVertical: boolean;
    readonly fontFamily: string;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: options.isVertical ? "column" : "row",
      alignItems: options.isVertical ? "stretch" : "flex-start",
      gap: 0,
      margin: 0,
      padding: 0,
      fontFamily: options.fontFamily,
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveFontWeights(config: ResolvedVolouxConfig): {
    readonly medium: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly semibold: NonNullable<PrimitiveStyle["fontWeight"]>;
  } {
    return {
      medium: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      semibold: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
    };
  }
}
