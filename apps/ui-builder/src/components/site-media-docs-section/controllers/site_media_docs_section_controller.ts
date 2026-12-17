import { BaseController } from "@voloux/ui/core";

import { SiteMediaDocsSectionModel } from "../models/site_media_docs_section_model.ts";

import type { SiteToastTrigger } from "../../../types/site_toast_trigger.ts";
import type { SiteMediaDocsSectionState } from "../types/site_media_docs_section_state.ts";

export class SiteMediaDocsSectionController extends BaseController<
  SiteMediaDocsSectionState,
  SiteMediaDocsSectionModel
> {
  constructor(model: SiteMediaDocsSectionModel = new SiteMediaDocsSectionModel()) {
    super(model);
  }

  openSupportGuides(onNotify: SiteToastTrigger): void {
    this.model.recordGuidesOpened();
    onNotify("Support Docs Opened", "Loaded full FAQ & API guide.", "info");
  }
}
