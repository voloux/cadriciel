import type { AvatarShape, AvatarSize } from "../../avatar/index.js";

export interface AvatarGroupOptions {
  readonly itemCount: number;
  readonly max: number;
  readonly size: AvatarSize;
  readonly shape: AvatarShape;
  readonly reducedMotion: boolean;
  readonly rtl: boolean;
}
