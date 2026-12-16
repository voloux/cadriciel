import type { ResolvedVolouxConfig, VolouxConfig, VolouxPreset } from "@voloux/ui/config";
import type { CompiledTokenSet, ContrastAuditEntry } from "@voloux/ui/tokens";

import type { BuilderBackdropMode } from "./builder-backdrop-mode";
import type { BuilderImportStatus } from "./builder-import-status";
import type { BuilderViewportMode } from "./builder-viewport-mode";

export interface BuilderConfigState {
  readonly config: VolouxConfig;
  readonly resolvedConfig: ResolvedVolouxConfig;
  readonly compiledTokens: CompiledTokenSet;
  readonly auditEntries: readonly ContrastAuditEntry[];
  readonly failedAuditCount: number;
  readonly backdropMode: BuilderBackdropMode;
  readonly viewportMode: BuilderViewportMode;
  readonly activeBrandId: string | undefined;
  readonly importStatus: BuilderImportStatus | undefined;
  readonly setBackdropMode: (next: BuilderBackdropMode) => void;
  readonly setViewportMode: (next: BuilderViewportMode) => void;
  readonly setFieldValue: (path: string, value: unknown) => void;
  readonly unsetFieldValue: (path: string) => void;
  readonly selectPreset: (preset: VolouxPreset) => void;
  readonly selectBrandTheme: (brandId: string, config: VolouxConfig) => void;
  readonly importJsonString: (rawJson: string, sourceLabel?: string) => boolean;
  readonly clearImportStatus: () => void;
  readonly resetConfig: () => void;
  readonly buildExportJson: (mode: "clean" | "full") => string;
}
