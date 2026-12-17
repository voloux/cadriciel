import type { OxfmtConfig } from "oxfmt";

export interface FormatConfigOptions extends Partial<OxfmtConfig> {
  readonly internalPatterns?: readonly string[];
}
