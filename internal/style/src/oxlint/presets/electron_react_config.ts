import { webReactConfig } from "./web_react_config.js";

import type { OxlintConfig } from "oxlint";

export const electronReactConfig: OxlintConfig = {
  extends: [webReactConfig],
  plugins: ["react", "jsx-a11y"],
  env: { es2024: true, "shared-node-browser": false, browser: true },
};
