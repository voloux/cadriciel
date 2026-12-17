import type { ResolvedVolouxConfig } from "@voloux/ui/config";

import type { CliCommandResult } from "./cli_command_result.js";

export type ConfigLoadResult =
  | { readonly ok: true; readonly config: ResolvedVolouxConfig }
  | { readonly ok: false; readonly result: CliCommandResult };
