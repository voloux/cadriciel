import { BaseController } from "@voloux/ui/core";

import { SiteHeroSectionModel } from "../models/site_hero_section_model.ts";

import type { SiteToastTrigger } from "../../../types/site_toast_trigger.ts";
import type { HeroSnapshotMode } from "../types/hero_snapshot_mode.ts";
import type { SiteHeroSectionState } from "../types/site_hero_section_state.ts";

export class SiteHeroSectionController extends BaseController<
  SiteHeroSectionState,
  SiteHeroSectionModel
> {
  constructor(model: SiteHeroSectionModel = new SiteHeroSectionModel()) {
    super(model);
  }

  openTour(): void {
    this.model.setTourOpen(true);
  }

  closeTour(): void {
    this.model.setTourOpen(false);
  }

  finishTour(onNotify: SiteToastTrigger): void {
    this.model.setTourOpen(false);
    onNotify("Tour Complete", "Try editing any control on the left panel.", "success");
  }

  selectPlanTarget(id: string, onNotify: SiteToastTrigger): void {
    if (id === "self-hosted") {
      this.model.setPlanTarget("Self-Hosted");
    } else if (id === "enterprise") {
      this.model.setPlanTarget("Enterprise");
    } else {
      this.model.setPlanTarget("Cloud");
    }
    onNotify("Deployment Target Updated", `Selected ${id} environment.`, "info");
  }

  toggleLiveSync(next: boolean, onNotify: SiteToastTrigger): void {
    this.model.setLiveSync(next);
    onNotify(
      next ? "Live Sync Enabled" : "Live Sync Paused",
      next ? "Streaming workspace updates every 2 seconds." : "Manual refresh mode enabled.",
      "info",
    );
  }

  setCustomerRating(next: number, onNotify: SiteToastTrigger): void {
    this.model.setCustomerRating(next);
    onNotify("Thanks for Rating", `Recorded ${next}/5 platform score.`, "brand");
  }

  setSnapshotMode(mode: HeroSnapshotMode): void {
    this.model.setLayoutDensityPreview(mode);
  }
}
