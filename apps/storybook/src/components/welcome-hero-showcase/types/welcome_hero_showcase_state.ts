import type { PackageManagerId } from "./package_manager_id.js";
import type { PreviewScheme } from "./preview_scheme.js";

export interface WelcomeHeroShowcaseState {
  readonly selectedId: string;
  readonly previewScheme: PreviewScheme;
  readonly packageManager: PackageManagerId;
  readonly activePreviewTab: string;
  readonly workspaceName: string;
  readonly concentricEnabled: boolean;
  readonly apcaGuardEnabled: boolean;
  readonly releaseScore: number;
}
