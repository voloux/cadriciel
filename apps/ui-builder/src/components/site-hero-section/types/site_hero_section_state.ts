import type { HeroSnapshotMode } from "./hero_snapshot_mode.ts";

export interface SiteHeroSectionState {
  readonly tourOpen: boolean;
  readonly liveSync: boolean;
  readonly planTarget: string;
  readonly customerRating: number;
  readonly layoutDensityPreview: HeroSnapshotMode;
}
