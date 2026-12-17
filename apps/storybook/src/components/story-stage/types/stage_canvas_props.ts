import type { ReactNode } from "react";

export interface StageCanvasProps {
  readonly effectiveBackdrop: "canvas" | "ambient-mesh";
  readonly direction: "ltr" | "rtl" | "auto";
  readonly viewMode: "story" | "docs";
  readonly fullWidth: boolean;
  readonly children: ReactNode;
}
