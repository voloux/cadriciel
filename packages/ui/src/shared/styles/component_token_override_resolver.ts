import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ComponentTokenOverrideInput } from "../types/component_token_override_input.js";

export class ComponentTokenOverrideResolver extends BaseStyleResolver<
  ComponentTokenOverrideInput,
  PrimitiveStyle
> {
  static parseRadiusToken(tokenValue: string | undefined, fallback: number): number {
    if (tokenValue === undefined) {
      return fallback;
    }
    const trimmed = tokenValue.trim();
    if (trimmed.length === 0) {
      return fallback;
    }
    const match = /^(-?\d+(?:\.\d+)?)\s*(?:px)?$/i.exec(trimmed);
    if (match === null) {
      return fallback;
    }
    const parsed = Number(match[1]);
    if (!Number.isFinite(parsed)) {
      return fallback;
    }
    return Math.max(0, parsed);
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
