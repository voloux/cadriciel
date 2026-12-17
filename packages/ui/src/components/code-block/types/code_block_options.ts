import type { ResolvedVolouxConfig } from "@voloux/ui/config";

export interface CodeBlockOptions {
  readonly language?: string | undefined;
  readonly title?: string | undefined;
  readonly showLineNumbers?: boolean | undefined;
  readonly addedLinesCount: number;
  readonly removedLinesCount: number;
  readonly wordWrap?: boolean | undefined;
  readonly showWrapToggle?: boolean | undefined;
  readonly defaultExpanded?: boolean | undefined;
  readonly copyable?: boolean | undefined;
  readonly copyLabel?: string | undefined;
  readonly copiedLabel?: string | undefined;
  readonly systemReducedMotion: boolean;
  readonly configReducedMotion: ResolvedVolouxConfig["motion"]["reducedMotion"];
  readonly durationScale: number;
}
