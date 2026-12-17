import { BaseModel } from "@voloux/ui/core";

import type { HeroSnapshotMode } from "../types/hero_snapshot_mode.ts";
import type { SiteHeroSectionState } from "../types/site_hero_section_state.ts";

export class SiteHeroSectionModel extends BaseModel<SiteHeroSectionState> {
  constructor() {
    super({
      tourOpen: false,
      liveSync: true,
      planTarget: "Cloud",
      customerRating: 5,
      layoutDensityPreview: "product",
    });
  }

  setTourOpen(tourOpen: boolean): void {
    this.updateState((prev) => (prev.tourOpen === tourOpen ? prev : { ...prev, tourOpen }));
  }

  setLiveSync(liveSync: boolean): void {
    this.updateState((prev) => (prev.liveSync === liveSync ? prev : { ...prev, liveSync }));
  }

  setPlanTarget(planTarget: string): void {
    this.updateState((prev) => (prev.planTarget === planTarget ? prev : { ...prev, planTarget }));
  }

  setCustomerRating(customerRating: number): void {
    this.updateState((prev) =>
      prev.customerRating === customerRating ? prev : { ...prev, customerRating },
    );
  }

  setLayoutDensityPreview(layoutDensityPreview: HeroSnapshotMode): void {
    this.updateState((prev) =>
      prev.layoutDensityPreview === layoutDensityPreview ? prev : { ...prev, layoutDensityPreview },
    );
  }
}
