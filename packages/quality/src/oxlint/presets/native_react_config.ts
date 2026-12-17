import { BROWSER_ONLY_GLOBALS } from "../constants/browser_only_globals.js";
import { NODE_ONLY_GLOBALS } from "../constants/node_only_globals.js";

import type { OxlintConfig } from "oxlint";

export const nativeReactConfig: OxlintConfig = {
  env: { es2024: true, "shared-node-browser": false },
  plugins: ["react"],
  rules: {
    "import/no-nodejs-modules": "error",
    "no-restricted-globals": ["error", ...NODE_ONLY_GLOBALS, ...BROWSER_ONLY_GLOBALS],
    "react/react-in-jsx-scope": "off",
    "react/hooks": "off",
    "react/exhaustive-effect-dependencies": "off",
    "react/rules-of-hooks": "error",
    "react/exhaustive-deps": "error",
    "react/jsx-key": "error",
    "react/no-array-index-key": "error",
    "react/no-danger": "error",
    "react/no-danger-with-children": "error",
    "react/no-unstable-nested-components": "error",
    "react/jsx-no-useless-fragment": "error",
    "react/self-closing-comp": "error",
    "react/jsx-boolean-value": ["error", "never"],
    "react/jsx-curly-brace-presence": ["error", { props: "never", children: "never" }],
    "react/jsx-pascal-case": "error",
    "react/hook-use-state": "error",
    "react/jsx-no-constructed-context-values": "error",
    "react/only-export-components": "error",
    "react/no-children-prop": "error",
  },
};
