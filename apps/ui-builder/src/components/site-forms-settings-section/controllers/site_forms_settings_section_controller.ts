import { BaseController } from "@voloux/ui/core";

import { SiteFormsSettingsSectionModel } from "../models/site_forms_settings_section_model.ts";

import type { SiteToastTrigger } from "../../../types/site_toast_trigger.ts";
import type { SiteFormsSettingsSectionState } from "../types/site_forms_settings_section_state.ts";

export class SiteFormsSettingsSectionController extends BaseController<
  SiteFormsSettingsSectionState,
  SiteFormsSettingsSectionModel
> {
  constructor(model: SiteFormsSettingsSectionModel = new SiteFormsSettingsSectionModel()) {
    super(model);
  }

  setWorkspaceName(value: string): void {
    this.model.setWorkspaceName(value);
  }

  setBio(value: string): void {
    this.model.setBio(value);
  }

  setSettingFilter(value: string): void {
    this.model.setSettingFilter(value);
  }

  setCadence(value: string): void {
    this.model.setCadence(value);
  }

  setAutoDeploy(value: boolean): void {
    this.model.setAutoDeploy(value);
  }

  setStrictSso(value: boolean): void {
    this.model.setStrictSso(value);
  }

  setTermsAccepted(value: boolean): void {
    this.model.setTermsAccepted(value);
  }

  setRateLimit(value: number): void {
    this.model.setRateLimit(value);
  }

  setBillingMode(value: string): void {
    this.model.setBillingMode(value);
  }

  discardProfile(onNotify: SiteToastTrigger): void {
    this.model.setWorkspaceName("Northstar Labs");
    onNotify("Form Reset", "Restored organization defaults.", "info");
  }

  saveProfile(onNotify: SiteToastTrigger): void {
    onNotify(
      "Profile Saved",
      `Updated ${this.model.getState().workspaceName} settings.`,
      "success",
    );
  }

  confirmRotateKeys(onNotify: SiteToastTrigger): void {
    this.model.setRotatedKeys(true);
    onNotify("API Keys Rotated", "All signing keys have been rotated and propagated.", "warning");
  }
}
