import { BaseModel } from "@voloux/ui/core";

import type { SiteMediaDocsSectionState } from "../types/site_media_docs_section_state.ts";

export class SiteMediaDocsSectionModel extends BaseModel<SiteMediaDocsSectionState> {
  constructor() {
    super({ guidesOpenedCount: 0 });
  }

  recordGuidesOpened(): void {
    this.updateState((prev) => ({ ...prev, guidesOpenedCount: prev.guidesOpenedCount + 1 }));
  }
}
