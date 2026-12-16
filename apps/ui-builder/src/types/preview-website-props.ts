import type { BuilderBackdropMode } from "./builder-backdrop-mode";
import type { BuilderViewportMode } from "./builder-viewport-mode";

export interface PreviewWebsiteProps {
  readonly backdropMode: BuilderBackdropMode;
  readonly viewportMode: BuilderViewportMode;
}
