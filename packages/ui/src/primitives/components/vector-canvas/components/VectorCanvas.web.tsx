import { VectorCanvasController } from "../controllers/vector_canvas_controller.js";

import type { CSSProperties, ReactElement } from "react";

import type { VectorCanvasProps } from "../types/vector_canvas_props.js";

export function VectorCanvas(props: VectorCanvasProps): ReactElement {
  const { width, height, viewBox, paths, role, ariaLabel, ariaHidden, testId, style } = props;
  const resolvedViewBox = VectorCanvasController.resolveViewBox(width, height, viewBox);
  const cssStyle: CSSProperties | undefined = style;

  const seenKeys = new Map<string, number>();

  return (
    <svg
      aria-hidden={ariaHidden}
      aria-label={ariaLabel}
      data-testid={testId}
      height={height}
      role={role}
      style={cssStyle}
      viewBox={resolvedViewBox}
      width={width}
    >
      {paths.map((cmd) => {
        const baseKey = `${cmd.d}|${cmd.fill ?? "none"}|${cmd.stroke ?? "none"}`;
        const count = seenKeys.get(baseKey) ?? 0;
        seenKeys.set(baseKey, count + 1);
        const key = count === 0 ? baseKey : `${baseKey}#${String(count)}`;
        const resolvedPathStyle: CSSProperties | undefined =
          VectorCanvasController.resolvePathStyle(cmd);

        return (
          <path
            d={cmd.d}
            fill={cmd.fill ?? "none"}
            fillRule={cmd.fillRule}
            key={key}
            opacity={cmd.opacity}
            stroke={cmd.stroke}
            strokeDasharray={cmd.strokeDasharray}
            strokeDashoffset={cmd.strokeDashoffset}
            strokeLinecap={cmd.strokeLinecap}
            strokeLinejoin={cmd.strokeLinejoin}
            strokeWidth={cmd.strokeWidth}
            style={resolvedPathStyle}
          />
        );
      })}
    </svg>
  );
}
