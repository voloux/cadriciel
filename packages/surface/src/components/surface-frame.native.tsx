import { useContext, useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { ConcentricRadiusContext } from "../context/concentric-radius-context.js";
import { InheritedTextStyleContext } from "../context/inherited-text-style-context.js";
import { useVolouxContext } from "../hooks/use-voloux-context.js";
import { resolveSurfaceRecipe } from "../styles/resolve-surface-recipe.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { ResolvedVolouxConfig } from "@voloux/config";
import type { SchemeTokenSet, SemanticTone } from "@voloux/tokens";

import type { InheritedTextStyle } from "../types/inherited-text-style.js";
import type { SurfaceFrameProps } from "../types/surface-frame-props.js";
import type { SurfaceInteractionState } from "../types/surface-interaction-state.js";
import type { SurfaceRecipe } from "../types/surface-recipe.js";

const baseStyles = StyleSheet.create({ frame: { position: "relative" } });

const STRIPPED_VIEW_STYLE_KEYS: ReadonlySet<string> = new Set([
  // Web-only CSS properties
  "cursor",
  "transition",
  "boxShadow",
  "backdropFilter",
  "WebkitBackdropFilter",
  "userSelect",
  "whiteSpace",
  "boxSizing",
  "outline",
  "outlineOffset",
  "touchAction",
  "backgroundImage",
  "backgroundRepeat",
  "backgroundSize",
  "backgroundPosition",
  "textDecoration",
  "overflowX",
  "overflowY",
  "willChange",
  // Text style keys invalid on React Native View
  "color",
  "fontFamily",
  "fontSize",
  "fontWeight",
  "fontStyle",
  "lineHeight",
  "letterSpacing",
  "textAlign",
  "textTransform",
  "fontVariant",
  "fontVariantNumeric",
  "fontOpticalSizing",
]);

function resolveNativeShadowColor(
  config: ResolvedVolouxConfig,
  activeTokens: SchemeTokenSet,
  tone: SemanticTone,
): string {
  const { model } = config.surface.elevation;
  if (model === "ambient-glow") {
    return activeTokens.ramps[tone].step9;
  }
  if (model === "hard-offset") {
    return activeTokens.foreground;
  }
  return "#000000";
}

function buildNativeSurfaceStyle(
  recipe: SurfaceRecipe,
  config: ResolvedVolouxConfig,
  activeTokens: SchemeTokenSet,
  tone: SemanticTone,
  state: SurfaceInteractionState,
  padding: number | undefined,
  suppressTransform: boolean,
  extraStyle: SurfaceFrameProps["style"],
): ViewStyle {
  const style: Record<string, unknown> = {
    backgroundColor: recipe.backgroundColor,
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

  if (state === "focus") {
    style.borderColor = activeTokens.focusRing;
    style.borderWidth = Math.max(2, config.interaction.focusRing.width);
  }

  if (recipe.elevationShadowOpacity > 0) {
    style.shadowColor = resolveNativeShadowColor(config, activeTokens, tone);
    style.shadowOffset = recipe.elevationShadowOffset;
    style.shadowRadius = recipe.elevationShadowRadius;
    style.shadowOpacity = recipe.elevationShadowOpacity;
    if (recipe.backdropBlur <= 0) {
      style.elevation = Math.max(1, Math.round(recipe.elevationShadowRadius / 3));
    }
  }

  if (!suppressTransform) {
    const transforms: Array<Record<string, number>> = [];
    if (recipe.transformTranslateY !== 0) {
      transforms.push({ translateY: recipe.transformTranslateY });
    }
    if (recipe.transformScale !== 1) {
      transforms.push({ scale: recipe.transformScale });
    }
    if (transforms.length > 0) {
      style.transform = transforms;
    }

    if (recipe.opacity < 1) {
      style.opacity = recipe.opacity;
    }
  }

  if (extraStyle !== undefined) {
    const definedExtra: Record<string, unknown> = {};
    const entries: ReadonlyArray<readonly [string, unknown]> = Object.entries(extraStyle);
    for (const [key, value] of entries) {
      if (value === undefined || STRIPPED_VIEW_STYLE_KEYS.has(key)) {
        continue;
      }
      if (key === "display" && value !== "flex" && value !== "none") {
        continue;
      }
      definedExtra[key] = value;
    }
    return { ...baseStyles.frame, ...style, ...definedExtra };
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
        tone,
        state,
        props.padding,
        suppressTransform,
        props.style,
      ),
    [recipe, config, activeTokens, tone, state, props.padding, suppressTransform, props.style],
  );

  const inheritedTextStyle = useMemo<InheritedTextStyle>(
    () => ({ ...parentTextStyle, color: recipe.foregroundColor }),
    [parentTextStyle, recipe.foregroundColor],
  );

  return (
    <View ref={props.ref} nativeID={props.id} style={nativeStyle} testID={props.testID}>
      <ConcentricRadiusContext value={recipe.innerRadius}>
        <InheritedTextStyleContext value={inheritedTextStyle}>
          {props.children}
        </InheritedTextStyleContext>
      </ConcentricRadiusContext>
    </View>
  );
}
