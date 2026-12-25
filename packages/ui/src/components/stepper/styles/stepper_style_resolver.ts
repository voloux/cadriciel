import { TextScaleResolver } from "@voloux/ui/tokens";

import { FontWeightStyleResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { StepperStatus } from "../types/stepper_status.js";

export class StepperStyleResolver {
  static readonly #BADGE_SIZE = 28;
  /** Connectors are never shorter than this, or than the second one next to hidden labels. */
  static readonly CONNECTOR_WIDTH = 12;
  static readonly COMPACT_CONNECTOR_WIDTH = 4;

  static resolveBadgeSize(tokens: CompiledTokenSet): number {
    return TextScaleResolver.resolveRoom(tokens, StepperStyleResolver.#BADGE_SIZE);
  }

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
    readonly isCompact: boolean;
    readonly fontFamily: string;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: options.isVertical ? "column" : "row",
      flexWrap: options.isCompact ? "wrap" : undefined,
      alignItems: options.isVertical ? "stretch" : "center",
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
