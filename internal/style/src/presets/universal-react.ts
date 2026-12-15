import { nativeReactConfig } from "./native.js";
import { webConfig, webReactConfig } from "./web.js";

import type { OxlintConfig } from "oxlint";

export const universalReactConfig: OxlintConfig = {
  extends: [nativeReactConfig],
  overrides: [
    {
      files: ["**/*.web.{ts,tsx}"],
      plugins: ["react", "jsx-a11y"],
      env: { es2024: true, "shared-node-browser": false, browser: true },
      rules: { ...webConfig.rules, ...webReactConfig.rules },
    },
    {
      files: ["**/*.native.{ts,tsx}"],
      plugins: ["react"],
      env: { es2024: true, "shared-node-browser": false },
      ...(nativeReactConfig.rules !== undefined ? { rules: nativeReactConfig.rules } : {}),
    },
  ],
};
