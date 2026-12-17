import type { ResolvedVolouxConfig, VolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet, ContrastAuditEntry } from "@voloux/ui/tokens";

import type { BuilderImportStatus } from "../../../builder-config/index.ts";

export interface ConfigJsonAuditPanelProps {
  readonly config: VolouxConfig;
  readonly resolvedConfig: ResolvedVolouxConfig;
  readonly compiledTokens: CompiledTokenSet;
  readonly auditEntries: readonly ContrastAuditEntry[];
  readonly failedAuditCount: number;
  readonly importStatus: BuilderImportStatus | undefined;
  readonly onBuildExportJson: (mode: "clean" | "full") => string;
  readonly onDownloadJson: (mode: "clean" | "full") => void;
  readonly onTriggerFileImport: () => void;
  readonly onImportJsonString: (rawJson: string, sourceLabel?: string) => boolean;
}
