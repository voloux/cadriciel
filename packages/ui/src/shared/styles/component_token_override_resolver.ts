import { BaseStyleResolver } from "@voloux/ui/core";
import { TokenCompilerController } from "@voloux/ui/tokens";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ComponentRadiusToken } from "../types/component_radius_token.js";
import type { ComponentTokenOverrideInput } from "../types/component_token_override_input.js";
import type { RadiusStep } from "../types/radius_step.js";

export class ComponentTokenOverrideResolver extends BaseStyleResolver<
  ComponentTokenOverrideInput,
  PrimitiveStyle
> {
  static readonly #REM_PX = 16;

  /** Step of the radius scale that each token stands in for. */
  static readonly #BASE_STEP: Readonly<Record<ComponentRadiusToken, RadiusStep>> = {
    buttonRadius: "md",
    cardRadius: "lg",
    inputRadius: "md",
    modalRadius: "xl",
    popoverRadius: "md",
    toastRadius: "md",
  };

  /** Radius from `defaults.tokens`, or the component's own radius when it is not configured. */
  static resolveRadius(
    tokens: CompiledTokenSet,
    token: ComponentRadiusToken,
    fallback: number,
  ): number {
    return ComponentTokenOverrideResolver.parseRadiusToken(
      tokens.config.defaults.tokens[token],
      fallback,
    );
  }

  /**
   * Radius of a part that is drawn on another step of the radius scale than the token itself, such
   * as a compact button inside a field or a card inside a board lane. The configured radius is
   * scaled by the same ratio, so small parts do not end up looking rounder than the large ones.
   */
  static resolvePartRadius(
    tokens: CompiledTokenSet,
    token: ComponentRadiusToken,
    step: RadiusStep,
  ): number {
    const partRadius = tokens.radii[step];
    const baseRadius = tokens.radii[ComponentTokenOverrideResolver.#BASE_STEP[token]];
    const configuredRadius = ComponentTokenOverrideResolver.resolveRadius(tokens, token, -1);
    if (configuredRadius < 0) {
      return partRadius;
    }
    return baseRadius > 0
      ? Math.round((configuredRadius * partRadius) / baseRadius)
      : configuredRadius;
  }

  /**
   * Radius of a row that sits `inset` pixels inside a surface drawn with the token's radius, such
   * as an option in a dropdown. Both corners run parallel, so a square panel gets square rows.
   */
  static resolveRowRadius(
    tokens: CompiledTokenSet,
    token: ComponentRadiusToken,
    fallback: number,
    inset: number,
  ): number {
    return TokenCompilerController.computeConcentricRadius(
      ComponentTokenOverrideResolver.resolveRadius(tokens, token, fallback),
      inset,
      tokens.config.geometry.concentricRadius,
      tokens.config.geometry.concentricRadiusFloor,
    );
  }

  static parseRadiusToken(tokenValue: string | undefined, fallback: number): number {
    if (tokenValue === undefined) {
      return fallback;
    }
    const trimmed = tokenValue.trim();
    if (trimmed.length === 0) {
      return fallback;
    }
    const match = /^(-?\d+(?:\.\d+)?)\s*(px|rem)?$/i.exec(trimmed);
    if (match === null) {
      return fallback;
    }
    const parsed = Number(match[1]);
    if (!Number.isFinite(parsed)) {
      return fallback;
    }
    const scale = match[2]?.toLowerCase() === "rem" ? ComponentTokenOverrideResolver.#REM_PX : 1;
    return Math.max(0, parsed * scale);
  }

  static resolveColorToken(tokenValue: string | undefined): string | undefined {
    if (tokenValue === undefined) {
      return undefined;
    }
    const trimmed = tokenValue.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }

  resolve(input: ComponentTokenOverrideInput): PrimitiveStyle {
    const style: Record<string, string | number> = {};
    if (input.radiusToken !== undefined && input.fallbackRadius !== undefined) {
      style["borderRadius"] = ComponentTokenOverrideResolver.parseRadiusToken(
        input.radiusToken,
        input.fallbackRadius,
      );
    }
    const color = ComponentTokenOverrideResolver.resolveColorToken(input.colorToken);
    if (color !== undefined) {
      style["backgroundColor"] = color;
    }
    return style;
  }
}
