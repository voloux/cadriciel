import { useContext, useMemo } from "react";
import { StyleSheet, View } from "react-native";

import {
  InheritedTextStyleContext,
  NativeFlowContext,
  NativeScrollStyleResolver,
} from "@voloux/ui/core";

import { ConcentricRadiusContext } from "../../../context/concentric_radius_context.js";
import { SurfaceBackdropContext } from "../../../context/surface_backdrop_context.js";
import { VolouxContext } from "../../../context/voloux_context.js";
import { SurfaceContentController } from "../../../controllers/surface_content_controller.js";
import { useSurfaceVariables } from "../../../hooks/use-surface-variables/index.js";
import { useVolouxContext } from "../../../hooks/use-voloux-context/index.js";
import { BackdropColorResolver } from "../../../utils/backdrop_color_resolver.js";
import { ContentLayout } from "../../content-layout/components/ContentLayout.native.js";
import { SurfaceFrameController } from "../controllers/surface_frame_controller.js";

import type { ReactElement } from "react";
import type { ViewStyle } from "react-native";

import type { InheritedTextStyle } from "@voloux/ui/core";

import type { SurfaceFrameProps } from "../types/surface_frame_props.js";

export function SurfaceFrame(props: SurfaceFrameProps): ReactElement {
  const context = useVolouxContext();
  const { config, tokens, scheme, activeTokens, reducedTransparency } = context;
  const parentRadius = useContext(ConcentricRadiusContext);
  const behind = useContext(SurfaceBackdropContext) ?? activeTokens.canvas;
  const parentTextStyle = useContext(InheritedTextStyleContext);

  const tier = props.tier ?? "base";
  const emphasis = props.emphasis ?? "soft";
  const tone = props.tone ?? "neutral";
  const state = props.state ?? "rest";
  const suppressTransform = props.suppressTransform === true;
  const { fill } = props;
  const surfaceVariables = useSurfaceVariables();
  const flow = useContext(NativeFlowContext);
  const contentContext = SurfaceContentController.resolveContext(context, {
    tier,
    emphasis,
    tone,
    fill,
  });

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
        elevated: props.elevated,
        backdrop: behind,
        distinct: props.distinct,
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
      props.elevated,
      behind,
      props.distinct,
      scheme,
      reducedTransparency,
      props.pointerAngle,
      props.radius,
      props.padding,
      parentRadius,
    ],
  );

  const fillInk =
    fill !== undefined && contentContext !== context
      ? contentContext.activeTokens.foreground
      : undefined;
  const nativeStyle = useMemo<ViewStyle>(
    () =>
      NativeScrollStyleResolver.resolveFrame(
        props.style ?? {},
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
          SurfaceFrameController.withFill(props.style, fill, undefined),
          StyleSheet.hairlineWidth,
          surfaceVariables,
          flow,
        ),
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
      fill,
      surfaceVariables,
      flow,
    ],
  );
  const contentStyle = useMemo(
    () => (props.padding === undefined ? props.style : { padding: props.padding, ...props.style }),
    [props.padding, props.style],
  );

  const contentBackdrop = useMemo(
    () => BackdropColorResolver.flatten(nativeStyle.backgroundColor, behind),
    [nativeStyle.backgroundColor, behind],
  );
  const inheritedTextStyle = useMemo<InheritedTextStyle>(
    () => ({ ...parentTextStyle, color: fillInk ?? recipe.foregroundColor }),
    [parentTextStyle, fillInk, recipe.foregroundColor],
  );

  return (
    <View
      ref={props.ref}
      accessibilityLabel={props.ariaLabel}
      nativeID={props.id}
      style={nativeStyle}
      testID={props.testID}
    >
      <VolouxContext value={contentContext}>
        <ConcentricRadiusContext value={recipe.innerRadius}>
          <SurfaceBackdropContext value={contentBackdrop}>
            <InheritedTextStyleContext value={inheritedTextStyle}>
              <ContentLayout style={contentStyle}>{props.children}</ContentLayout>
            </InheritedTextStyleContext>
          </SurfaceBackdropContext>
        </ConcentricRadiusContext>
      </VolouxContext>
    </View>
  );
}
