export interface SiteFormsSettingsSectionState {
  readonly workspaceName: string;
  readonly bio: string;
  readonly settingFilter: string;
  readonly cadence: string;
  readonly autoDeploy: boolean;
  readonly strictSso: boolean;
  readonly termsAccepted: boolean;
  readonly rateLimit: number;
  readonly billingMode: string;
  readonly rotatedKeys: boolean;
}
