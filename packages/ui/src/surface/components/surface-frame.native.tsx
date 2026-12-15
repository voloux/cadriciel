import { useContext, useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { formatColorWithAlpha, parseColorToOklch } from "@voloux/ui/tokens";

import { ConcentricRadiusContext } from "../context/concentric-radius-context.js";
import { InheritedTextStyleContext } from "../context/inherited-text-style-context.js";
import { useVolouxContext } from "../hooks/use-voloux-context.js";
import { resolveSurfaceRecipe } from "../styles/resolve-surface-recipe.js";
import { normalizeNativeSurfaceStyle } from "../utils/normalize-native-surface-style.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { SchemeTokenSet, SemanticTone } from "@voloux/ui/tokens";

import type { InheritedTextStyle } from "../types/inherited-text-style.js";
import type { SurfaceEmphasis } from "../types/surface-emphasis.js";
import type { SurfaceFrameProps } from "../types/surface-frame-props.js";
import type { SurfaceInteractionState } from "../types/surface-interaction-state.js";
import type { SurfaceRecipe } from "../types/surface-recipe.js";

const baseStyles = StyleSheet.create({ frame: { position: "relative" } });

const NATIVE_UNBLURRED_GLASS_ALPHA_FLOOR = 0.88;

function resolveNativeShadowColor(
  config: ResolvedVolouxConfig,
  activeTokens: SchemeTokenSet,
  scheme: "light" | "dark",
  tone: SemanticTone,
  emphasis: SurfaceEmphasis,
): string {
  const { model } = config.surface.elevation;
  if (model === "ambient-glow") {
    if (scheme === "dark" && tone === "neutral") {
      return "#000000";
    }
    return activeTokens.ramps[tone].step9;
  }
  if (model === "neon-glow") {
    const activeTone = tone === "neutral" ? "brand" : tone;
    return activeTokens.ramps[activeTone].step9;
  }
  if (model === "clay-puff") {
    if (scheme === "dark") {
      return "#000000";
    }
    return tone === "neutral" ? activeTokens.ramps.neutral.step12 : activeTokens.ramps[tone].step11;
  }
  if (model === "hard-offset") {
    return config.preset === "neo-brutalist" && tone !== "neutral" && emphasis !== "solid"
      ? activeTokens.ramps[tone].step9
      : activeTokens.foreground;
  }
  return "#000000";
}

function applyNativeGlassFloor(backgroundColor: string, backdropBlur: number): string {
  if (backdropBlur <= 0 || backgroundColor === "transparent") {
    return backgroundColor;
  }
  const oklch = parseColorToOklch(backgroundColor);
  if (oklch.alpha >= NATIVE_UNBLURRED_GLASS_ALPHA_FLOOR) {
    return backgroundColor;
  }
  return formatColorWithAlpha(oklch, NATIVE_UNBLURRED_GLASS_ALPHA_FLOOR);
}

function buildNativeSurfaceStyle(
  recipe: SurfaceRecipe,
  config: ResolvedVolouxConfig,
  activeTokens: SchemeTokenSet,
  scheme: "light" | "dark",
  tone: SemanticTone,
  emphasis: SurfaceEmphasis,
  state: SurfaceInteractionState,
  focused: boolean | undefined,
  padding: number | undefined,
  suppressTransform: boolean,
  extraStyle: SurfaceFrameProps["style"],
): ViewStyle {
  const style: Record<string, unknown> = {
    backgroundColor: applyNativeGlassFloor(recipe.backgroundColor, recipe.backdropBlur),
    borderRadius: recipe.borderRadius,
  };

  if (padding !== undefined) {
    style.padding = padding;
  }

  if (recipe.borderWidth > 0 && recipe.borderStyle !== "none") {
    style.borderWidth =
      recipe.borderStyle === "hairline" ? StyleSheet.hairlineWidth : recipe.borderWidth;
    style.borderColor = recipe.borderColor;
  }

  if (focused === true || state === "focus") {
    style.borderColor = activeTokens.focusRing;
    style.borderWidth = Math.max(2, config.interaction.focusRing.width);
  }

  if (recipe.elevationShadowOpacity > 0) {
    style.shadowColor = resolveNativeShadowColor(config, activeTokens, scheme, tone, emphasis);
    style.shadowOffset = recipe.elevationShadowOffset;
    style.shadowRadius = recipe.elevationShadowRadius;
    style.shadowOpacity = recipe.elevationShadowOpacity;
    if (recipe.backdropBlur <= 0 && recipe.elevationShadowRadius > 0) {
      style.elevation = Math.max(1, Math.round(recipe.elevationShadowRadius / 3));
    }
  }

  if (!suppressTransform) {
    const transforms: Array<Record<string, number>> = [];
    if (recipe.transformTranslateX !== 0) {
      transforms.push({ translateX: recipe.transformTranslateX });
    }
    if (recipe.transformTranslateY !== 0) {
      transforms.push({ translateY: recipe.transformTranslateY });
    }
    if (recipe.transformScale !== 1) {
      transforms.push({ scale: recipe.transformScale });
    }
    if (transforms.length > 0) {
      style.transform = transforms;
    }
  }

  if (recipe.opacity < 1 && (!suppressTransform || state === "disabled" || state === "loading")) {
    style.opacity = recipe.opacity;
  }

  if (extraStyle !== undefined) {
    const normalizedExtra = normalizeNativeSurfaceStyle(extraStyle);
    return { ...baseStyles.frame, ...style, ...normalizedExtra };
  }
  return { ...baseStyles.frame, ...style };
}

export function SurfaceFrame(props: SurfaceFrameProps): ReactElement {
  const { config, tokens, scheme, activeTokens, reducedTransparency } = useVolouxContext();
  const parentRadius = useContext(ConcentricRadiusContext);
  const parentTextStyle = useContext(InheritedTextStyleContext);

  const tier = props.tier ?? "base";
  const emphasis = props.emphasis ?? "soft";
  const tone = props.tone ?? "neutral";
  const state = props.state ?? "rest";
  const suppressTransform = props.suppressTransform === true;

  const recipe = useMemo(
    () =>
      resolveSurfaceRecipe(tokens, {
        tier,
        emphasis,
        tone,
        state,
        focused: props.focused,
        invalid: props.invalid,
        selected: props.selected,
        scheme,
        reducedTransparency,
        pointerAngle: props.pointerAngle,
        radius: props.radius,
        padding: props.padding,
        parentRadius: parentRadius ?? undefined,
      }),
    [
      tokens,
      tier,
      emphasis,
      tone,
      state,
      props.focused,
      props.invalid,
      props.selected,
      scheme,
      reducedTransparency,
      props.pointerAngle,
      props.radius,
      props.padding,
      parentRadius,
    ],
  );

  const nativeStyle = useMemo(
    () =>
      buildNativeSurfaceStyle(
        recipe,
        config,
        activeTokens,
        scheme,
        tone,
        emphasis,
        state,
        props.focused,
        props.padding,
        suppressTransform,
        props.style,
      ),
    [
      recipe,
      config,
      activeTokens,
      scheme,
      tone,
      emphasis,
      state,
      props.focused,
      props.padding,
      suppressTransform,
      props.style,
    ],
  );

  const inheritedTextStyle = useMemo<InheritedTextStyle>(
    () => ({ ...parentTextStyle, color: recipe.foregroundColor }),
    [parentTextStyle, recipe.foregroundColor],
  );

  return (
    <View
      ref={props.ref}
      accessibilityLabel={props.ariaLabel}
      nativeID={props.id}
      style={nativeStyle}
      testID={props.testID}
    >
      <ConcentricRadiusContext value={recipe.innerRadius}>
        <InheritedTextStyleContext value={inheritedTextStyle}>
          {props.children}
        </InheritedTextStyleContext>
      </ConcentricRadiusContext>
    </View>
  );
}
