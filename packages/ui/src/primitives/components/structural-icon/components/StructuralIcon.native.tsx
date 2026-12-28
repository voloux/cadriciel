import { useContext, useMemo } from "react";

import {
  CssVariableResolver,
  InheritedTextStyleContext,
  VolouxContext,
  useSurfaceVariables,
} from "@voloux/ui/surface";

import { Box } from "../../box/components/Box.native.js";
import { IconAdapterContext } from "../../icon/context/icon_adapter_context.js";
import { IconDefaultsContext } from "../../icon/context/icon_defaults_context.js";
import { VectorCanvas } from "../../vector-canvas/components/VectorCanvas.native.js";
import { structuralIconPaths } from "../constants/structural_icon_paths.js";
import { StructuralIconController } from "../controllers/structural_icon_controller.js";

import type { ReactNode } from "react";

import type { StructuralIconProps } from "../types/structural_icon_props.js";

export function StructuralIcon(props: StructuralIconProps): ReactNode {
  const adapter = useContext(IconAdapterContext);
  const explicitDefaults = useContext(IconDefaultsContext);
  const volouxCtx = useContext(VolouxContext);
  const inheritedTextStyle = useContext(InheritedTextStyleContext);

  const presetIcons = volouxCtx !== null ? volouxCtx.config.icons : null;
  const resolvedDefaultSize =
    explicitDefaults?.defaultSize ??
    presetIcons?.defaultSize ??
    StructuralIconController.DEFAULT_SIZE;
  const resolvedDefaultStrokeWidth = explicitDefaults?.strokeWidth ?? presetIcons?.strokeWidth;
  const resolvedOpticalWeightMatch =
    explicitDefaults?.opticalWeightMatch ?? presetIcons?.opticalWeightMatch;
  const size = props.size ?? resolvedDefaultSize;
  const requestedColor = CssVariableResolver.resolve(props.color, useSurfaceVariables());
  const color = StructuralIconController.resolveNativeColor(
    typeof requestedColor === "string" ? requestedColor : undefined,
    inheritedTextStyle?.color,
    volouxCtx?.activeTokens.foreground,
  );
  const strokeWidth = StructuralIconController.resolveStrokeWidth(
    props.strokeWidth,
    resolvedDefaultStrokeWidth,
    resolvedOpticalWeightMatch,
    size,
    resolvedDefaultSize,
  );
  const strokeLinecap =
    props.lineCap ?? explicitDefaults?.lineCap ?? presetIcons?.lineCap ?? "round";
  const strokeLinejoin = StructuralIconController.resolveLineJoin(strokeLinecap);

  const paths = useMemo(
    () => [
      {
        d: structuralIconPaths[props.name],
        fill: "none",
        stroke: color,
        strokeWidth,
        strokeLinecap,
        strokeLinejoin,
      },
    ],
    [props.name, color, strokeWidth, strokeLinecap, strokeLinejoin],
  );

  if (adapter !== null) {
    const adaptedIcon = adapter.renderIcon({
      name: props.name,
      size,
      color,
      strokeWidth,
      lineCap: strokeLinecap,
      ariaLabel: props.ariaLabel,
      testId: props.testId,
    });
    return props.style === undefined ? (
      adaptedIcon
    ) : (
      <Box style={{ width: size, height: size, ...props.style }}>{adaptedIcon}</Box>
    );
  }

  return (
    <VectorCanvas
      ariaHidden={props.ariaLabel === undefined}
      ariaLabel={props.ariaLabel}
      height={size}
      paths={paths}
      style={props.style}
      testId={props.testId}
      viewBox="0 0 24 24"
      width={size}
    />
  );
}
