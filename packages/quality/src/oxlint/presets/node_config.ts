import { BROWSER_ONLY_GLOBALS } from "../constants/browser_only_globals.js";

import type { OxlintConfig } from "oxlint";

export const nodeConfig: OxlintConfig = {
  plugins: ["node"],
  env: { es2024: true, "shared-node-browser": false, node: true },
  rules: {
    "import/no-nodejs-modules": "off",
    "unicorn/prefer-node-protocol": "error",
    "node/callback-return": "error",
    "node/global-require": "error",
    "node/handle-callback-err": "error",
    "node/no-exports-assign": "error",
    "node/no-new-require": "error",
    "node/no-path-concat": "error",
    "unicorn/no-process-exit": "error",
    "no-restricted-globals": ["error", ...BROWSER_ONLY_GLOBALS],
  },
};
