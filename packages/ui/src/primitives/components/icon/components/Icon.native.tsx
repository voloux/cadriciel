import { useContext, useMemo } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import {
  CssVariableResolver,
  InheritedTextStyleContext,
  VolouxContext,
  useSurfaceVariables,
} from "@voloux/ui/surface";

import { Box } from "../../box/components/Box.native.js";
import { VectorCanvas } from "../../vector-canvas/components/VectorCanvas.native.js";
import { IconAdapterContext } from "../context/icon_adapter_context.js";
import { IconDefaultsContext } from "../context/icon_defaults_context.js";
import { IconController } from "../controllers/icon_controller.js";
import { IconRegistryController } from "../controllers/icon_registry_controller.js";

import type { ReactNode } from "react";

import type { IconProps } from "../types/icon_props.js";

export function Icon(props: IconProps): ReactNode {
  const adapter = useContext(IconAdapterContext);
  const explicitDefaults = useContext(IconDefaultsContext);
  const volouxCtx = useContext(VolouxContext);
  const inheritedTextStyle = useContext(InheritedTextStyleContext);

  const fallbackSize =
    explicitDefaults?.defaultSize ??
    volouxCtx?.config.icons.defaultSize ??
    IconController.DEFAULT_SIZE;
  const size = IconController.resolveSize(props.size, fallbackSize, volouxCtx?.tokens);

  let toneColor: string | undefined;
  if (props.tone !== undefined && volouxCtx !== null) {
    toneColor =
      props.tone === "neutral"
        ? volouxCtx.activeTokens.foregroundMuted
        : volouxCtx.activeTokens.ramps[props.tone].step11;
  }

  const requestedColor = CssVariableResolver.resolve(props.color, useSurfaceVariables());
  const color = IconController.resolveNativeColor(
    typeof requestedColor === "string" ? requestedColor : undefined,
    toneColor,
    explicitDefaults?.color,
    inheritedTextStyle?.color,
    volouxCtx?.activeTokens.foreground,
  );

  const isRtl = volouxCtx !== null ? volouxCtx.direction === "rtl" : false;
  const shouldMirrorInRtl =
    props.mirrorInRtl ??
    (volouxCtx?.config.icons.autoMirrorDirectionalIcons === true &&
    props.rotate === undefined &&
    props.flip === undefined
      ? IconController.isDirectionalIcon(props.name)
      : false);

  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = volouxCtx?.config.motion.profile === "instant" || systemReducedMotion;
  const mergedStyle = useMemo(
    () =>
      IconController.resolveWebStyle({
        style: props.style,
        rotate: props.rotate,
        flip: props.flip,
        mirrorInRtl: shouldMirrorInRtl,
        isRtl,
        spin: props.spin,
        isMotionReduced,
      }),
    [props.style, props.rotate, props.flip, shouldMirrorInRtl, isRtl, props.spin, isMotionReduced],
  );

  const vectorPaths = useMemo(
    () => IconController.toVectorPaths(IconRegistryController.resolvePaths(props.name), color),
    [props.name, color],
  );

  if (adapter !== null) {
    const adaptedIcon = adapter.renderIcon({
      name: props.name,
      size,
      color,
      ...IconController.resolveStroke({
        defaults: explicitDefaults,
        icons: volouxCtx?.config.icons,
        size,
        anchorSize: fallbackSize,
      }),
      ariaLabel: props.ariaLabel,
      testId: props.testId,
    });
    return mergedStyle === undefined ? (
      adaptedIcon
    ) : (
      <Box style={{ width: size, height: size, ...mergedStyle }}>{adaptedIcon}</Box>
    );
  }

  return (
    <VectorCanvas
      ariaHidden={props.ariaLabel === undefined}
      ariaLabel={props.ariaLabel}
      height={size}
      paths={vectorPaths}
      style={mergedStyle}
      testId={props.testId}
      viewBox="0 0 16 16"
      width={size}
    />
  );
}
