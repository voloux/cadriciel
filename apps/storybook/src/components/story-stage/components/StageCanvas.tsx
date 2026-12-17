import { useMemo } from "react";

import { useColorScheme } from "@voloux/ui/surface";

import { ambientMeshBackground } from "../../../constants/ambient_mesh_background.js";

import type { CSSProperties, ReactElement } from "react";

import type { StageCanvasProps } from "../types/stage_canvas_props.js";

export function StageCanvas({
  effectiveBackdrop,
  direction,
  viewMode,
  fullWidth,
  children,
}: StageCanvasProps): ReactElement {
  const resolvedScheme = useColorScheme();

  const surfaceBackground: CSSProperties = useMemo(() => {
    if (effectiveBackdrop === "ambient-mesh") {
      return {
        backgroundImage:
          resolvedScheme === "dark" ? ambientMeshBackground.dark : ambientMeshBackground.light,
        color: "var(--vx-fg)",
      };
    }
    return { backgroundColor: "var(--vx-canvas)", color: "var(--vx-fg)" };
  }, [effectiveBackdrop, resolvedScheme]);

  const stageStyle: CSSProperties = useMemo(() => {
    if (viewMode === "docs") {
      return {
        minHeight: "auto",
        padding: 24,
        overflow: "visible",
        borderRadius: 12,
        boxSizing: "border-box",
        ...surfaceBackground,
      };
    }
    return {
      minHeight: "100vh",
      padding: "24px 24px 80px 24px",
      boxSizing: "border-box",
      ...surfaceBackground,
    };
  }, [surfaceBackground, viewMode]);

  const dirAttr = direction === "auto" ? undefined : direction;

  if (viewMode === "docs") {
    return (
      <div style={stageStyle} dir={dirAttr}>
        {children}
      </div>
    );
  }

  return (
    <main style={stageStyle} dir={dirAttr}>
      <div
        style={
          fullWidth ? { width: "100%" } : { width: "100%", maxWidth: 1120, marginInline: "auto" }
        }
      >
        {children}
      </div>
    </main>
  );
}
