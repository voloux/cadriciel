import type { ResolvedVolouxConfig, VolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet, ContrastAuditEntry } from "@voloux/ui/tokens";

import type { BuilderBackdropMode } from "./builder_backdrop_mode.ts";
import type { BuilderImportStatus } from "./builder_import_status.ts";
import type { BuilderViewportMode } from "./builder_viewport_mode.ts";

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
}
