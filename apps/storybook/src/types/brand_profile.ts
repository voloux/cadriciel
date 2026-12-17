import type { BootstrapIconName } from "@voloux/ui";
import type { VolouxConfig } from "@voloux/ui/config";

import type { BrandMetricEntry } from "./brand_metric_entry.js";
import type { BrandTabEntry } from "./brand_tab_entry.js";

export interface BrandProfile {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly icon: BootstrapIconName;
  readonly avatarName: string;
  readonly badgeLabel: string;
  readonly primaryAction: string;
  readonly secondaryAction: string;
  readonly inputPlaceholder: string;
  readonly toggleLabel: string;
  readonly checkboxLabel?: string | undefined;
  readonly progressValue: number;
  readonly alertTitle: string;
  readonly alertDescription: string;
  readonly tabs: readonly BrandTabEntry[];
  readonly metrics: readonly BrandMetricEntry[];
  readonly usesAmbientBackdrop?: boolean | undefined;
  readonly config: VolouxConfig;
}
