import type { AvatarSize } from "../types/avatar-size.js";

interface AvatarSizeMetrics {
  readonly dimension: number;
  readonly fontSize: number;
  readonly presenceSize: number;
}

export const avatarSizeMap: Record<AvatarSize, AvatarSizeMetrics> = {
  xs: { dimension: 24, fontSize: 10, presenceSize: 7 },
  sm: { dimension: 32, fontSize: 12, presenceSize: 8 },
  md: { dimension: 40, fontSize: 14, presenceSize: 10 },
  lg: { dimension: 48, fontSize: 16, presenceSize: 12 },
  xl: { dimension: 64, fontSize: 22, presenceSize: 14 },
  xxl: { dimension: 88, fontSize: 28, presenceSize: 16 },
};
