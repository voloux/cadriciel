import { useContext, useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { ConcentricRadiusContext } from "../../../context/concentric_radius_context.js";
import { InheritedTextStyleContext } from "../../../context/inherited_text_style_context.js";
import { useVolouxContext } from "../../../hooks/use-voloux-context/index.js";
import { SurfaceFrameController } from "../controllers/surface_frame_controller.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { InheritedTextStyle } from "../../../types/inherited_text_style.js";
import type { SurfaceFrameProps } from "../types/surface_frame_props.js";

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
      SurfaceFrameController.resolveRecipe(tokens, {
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

  const nativeStyle = useMemo<ViewStyle>(
    () =>
      SurfaceFrameController.buildNativeSurfaceStyle(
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
        StyleSheet.hairlineWidth,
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
