import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const pluginSpecifier = realpathSync(
  fileURLToPath(new URL("../../plugin.js", import.meta.url)),
);
