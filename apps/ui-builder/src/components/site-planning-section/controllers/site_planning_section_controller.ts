import { BaseController } from "@voloux/ui/core";

import { SitePlanningSectionModel } from "../models/site_planning_section_model.ts";

import type { SiteToastTrigger } from "../../../types/site_toast_trigger.ts";
import type { SitePlanningSectionState } from "../types/site_planning_section_state.ts";

export class SitePlanningSectionController extends BaseController<
  SitePlanningSectionState,
  SitePlanningSectionModel
> {
  constructor(model: SitePlanningSectionModel = new SitePlanningSectionModel()) {
    super(model);
  }

  previousStage(): void {
    this.model.previousStep();
  }

  advanceStage(onNotify: SiteToastTrigger): void {
    const next = this.model.advanceStep();
    onNotify("Release Stage Updated", `Moved pipeline to stage ${next + 1}.`, "info");
  }
}
