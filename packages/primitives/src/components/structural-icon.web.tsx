import { Fragment, useContext } from "react";

import { VolouxContext } from "@voloux/surface";

import { structuralIconPaths } from "../constants/structural-icon-paths.js";
import { IconAdapterContext } from "../context/icon-adapter-context.js";
import { IconDefaultsContext } from "../context/icon-defaults-context.js";

import type { CSSProperties, ReactElement } from "react";

import type { StructuralIconProps } from "../types/structural-icon-props.js";

const DEFAULT_SIZE = 16;
const DEFAULT_COLOR = "currentColor";
const DEFAULT_STROKE_WIDTH = 2;
const MIN_OPTICAL_STROKE = 1;
const MAX_OPTICAL_STROKE = 3;

function resolveStrokeWidth(
  propStrokeWidth: number | undefined,
  defaultStrokeWidth: number | undefined,
  opticalWeightMatch: boolean | undefined,
  size: number,
): number {
  if (propStrokeWidth !== undefined) {
    return propStrokeWidth;
  }
  const baseStroke = defaultStrokeWidth ?? DEFAULT_STROKE_WIDTH;
  if (opticalWeightMatch === true && size > 0) {
    const scaled = Math.round(baseStroke * Math.sqrt(DEFAULT_SIZE / size) * 100) / 100;
    return Math.max(MIN_OPTICAL_STROKE, Math.min(MAX_OPTICAL_STROKE, scaled));
  }
  return baseStroke;
}

export function StructuralIcon(props: StructuralIconProps): ReactElement {
  const adapter = useContext(IconAdapterContext);
  const explicitDefaults = useContext(IconDefaultsContext);
  const volouxCtx = useContext(VolouxContext);
  const defaults = explicitDefaults ?? (volouxCtx !== null ? volouxCtx.config.icons : null);
  const size = props.size ?? defaults?.defaultSize ?? DEFAULT_SIZE;
  const color = props.color ?? DEFAULT_COLOR;
  const strokeWidth = resolveStrokeWidth(
    props.strokeWidth,
    defaults?.strokeWidth,
    defaults?.opticalWeightMatch,
    size,
  );
  const strokeLinecap = defaults?.lineCap ?? "round";
  const strokeLinejoin = strokeLinecap === "square" ? "miter" : "round";

  if (adapter !== null) {
    return (
      <Fragment>
        {adapter.renderIcon({
          name: props.name,
          size,
          color,
          strokeWidth,
          ariaLabel: props.ariaLabel,
          testId: props.testId,
        })}
      </Fragment>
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
