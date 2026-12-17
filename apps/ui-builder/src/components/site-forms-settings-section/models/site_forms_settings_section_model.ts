import { BaseModel } from "@voloux/ui/core";

import type { SiteFormsSettingsSectionState } from "../types/site_forms_settings_section_state.ts";

export class SiteFormsSettingsSectionModel extends BaseModel<SiteFormsSettingsSectionState> {
  constructor() {
    super({
      workspaceName: "Northstar Labs",
      bio: "Design systems & product infrastructure team shipping unified web and mobile apps.",
      settingFilter: "",
      cadence: "weekly",
      autoDeploy: true,
      strictSso: false,
      termsAccepted: true,
      rateLimit: 65,
      billingMode: "annual",
      rotatedKeys: false,
    });
  }

  setWorkspaceName(workspaceName: string): void {
    this.updateState((prev) =>
      prev.workspaceName === workspaceName ? prev : { ...prev, workspaceName },
    );
  }

  setBio(bio: string): void {
    this.updateState((prev) => (prev.bio === bio ? prev : { ...prev, bio }));
  }

  setSettingFilter(settingFilter: string): void {
    this.updateState((prev) =>
      prev.settingFilter === settingFilter ? prev : { ...prev, settingFilter },
    );
  }

  setCadence(cadence: string): void {
    this.updateState((prev) => (prev.cadence === cadence ? prev : { ...prev, cadence }));
  }

  setAutoDeploy(autoDeploy: boolean): void {
    this.updateState((prev) => (prev.autoDeploy === autoDeploy ? prev : { ...prev, autoDeploy }));
  }

  setStrictSso(strictSso: boolean): void {
    this.updateState((prev) => (prev.strictSso === strictSso ? prev : { ...prev, strictSso }));
  }

  setTermsAccepted(termsAccepted: boolean): void {
    this.updateState((prev) =>
      prev.termsAccepted === termsAccepted ? prev : { ...prev, termsAccepted },
    );
  }

  setRateLimit(rateLimit: number): void {
    this.updateState((prev) => (prev.rateLimit === rateLimit ? prev : { ...prev, rateLimit }));
  }

  setBillingMode(billingMode: string): void {
    this.updateState((prev) =>
      prev.billingMode === billingMode ? prev : { ...prev, billingMode },
    );
  }

  setRotatedKeys(rotatedKeys: boolean): void {
    this.updateState((prev) =>
      prev.rotatedKeys === rotatedKeys ? prev : { ...prev, rotatedKeys },
    );
  }
}
