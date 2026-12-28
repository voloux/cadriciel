import { useContext } from "react";

import { VolouxContext } from "@voloux/ui/surface";

import { IconAdapterContext } from "../../icon/context/icon_adapter_context.js";
import { IconDefaultsContext } from "../../icon/context/icon_defaults_context.js";
import { structuralIconPaths } from "../constants/structural_icon_paths.js";
import { StructuralIconController } from "../controllers/structural_icon_controller.js";

import type { CSSProperties, ReactNode } from "react";

import type { StructuralIconProps } from "../types/structural_icon_props.js";

export function StructuralIcon(props: StructuralIconProps): ReactNode {
  const adapter = useContext(IconAdapterContext);
  const explicitDefaults = useContext(IconDefaultsContext);
  const volouxCtx = useContext(VolouxContext);
  const presetIcons = volouxCtx !== null ? volouxCtx.config.icons : null;
  const resolvedDefaultSize =
    explicitDefaults?.defaultSize ??
    presetIcons?.defaultSize ??
    StructuralIconController.DEFAULT_SIZE;
  const resolvedDefaultStrokeWidth = explicitDefaults?.strokeWidth ?? presetIcons?.strokeWidth;
  const resolvedOpticalWeightMatch =
    explicitDefaults?.opticalWeightMatch ?? presetIcons?.opticalWeightMatch;
  const size = props.size ?? resolvedDefaultSize;
  const color = props.color ?? StructuralIconController.DEFAULT_COLOR;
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
      <span style={{ display: "inline-flex", flexShrink: 0, ...props.style }}>{adaptedIcon}</span>
    );
  }

  const pathData = structuralIconPaths[props.name];
  const isDecorative = props.ariaLabel === undefined;
  const cssStyle: CSSProperties | undefined = props.style;

  return (
    <svg
      aria-hidden={isDecorative ? true : undefined}
      aria-label={props.ariaLabel}
      data-testid={props.testId}
      data-vx-icon={props.name}
      fill="none"
      height={size}
      role={isDecorative ? undefined : "img"}
      stroke={color}
      strokeLinecap={strokeLinecap}
      strokeLinejoin={strokeLinejoin}
      strokeWidth={strokeWidth}
      style={cssStyle}
      viewBox="0 0 24 24"
      width={size}
    >
      <path d={pathData} />
    </svg>
  );
}
