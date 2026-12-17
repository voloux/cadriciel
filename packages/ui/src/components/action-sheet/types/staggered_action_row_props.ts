import type { ReactNode } from "react";

export interface StaggeredActionRowProps {
  readonly index: number;
  readonly reducedMotion: boolean;
  readonly durationScale: number;
  readonly children: ReactNode;
}
