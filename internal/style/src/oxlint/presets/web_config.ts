import { NODE_ONLY_GLOBALS } from "../constants/node_only_globals.js";
import { WEB_FOOTGUN_GLOBALS } from "../constants/web_footgun_globals.js";

import type { OxlintConfig } from "oxlint";

export const webConfig: OxlintConfig = {
  env: { es2024: true, "shared-node-browser": false, browser: true },
  rules: {
    "import/no-nodejs-modules": "error",
    "import/no-unassigned-import": [
      "error",
      { allow: ["**/*.css", "**/*.scss", "**/*.sass", "**/*.less", "**/*.pcss"] },
    ],
    "no-restricted-globals": ["error", ...NODE_ONLY_GLOBALS, ...WEB_FOOTGUN_GLOBALS],
    "unicorn/no-document-cookie": "error",
    "unicorn/no-invalid-remove-event-listener": "error",
    "unicorn/prefer-add-event-listener": "error",
    "unicorn/prefer-classlist-toggle": "error",
    "unicorn/prefer-dom-node-append": "error",
    "unicorn/prefer-dom-node-dataset": "error",
    "unicorn/prefer-dom-node-remove": "error",
    "unicorn/prefer-dom-node-text-content": "error",
    "unicorn/prefer-keyboard-event-key": "error",
    "unicorn/prefer-modern-dom-apis": "error",
    "unicorn/prefer-query-selector": "error",
    "unicorn/require-post-message-target-origin": "error",
  },
};
