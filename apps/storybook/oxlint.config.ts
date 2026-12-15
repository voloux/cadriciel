import { createLintConfig } from "@voloux/style/oxlint";

export default createLintConfig({
  target: "web-react",
  root: false,
  strictArchitecture: true,
  ignores: ["storybook-static/**"],
  overrides: [
    {
      files: ["**/*.stories.{ts,tsx}", ".storybook/**/*.{ts,tsx}"],
      rules: {
        "import/no-default-export": "off",
        "voloux/single-exported-unit": "off",
        "voloux/file-matches-export": "off",
        "voloux/folder-role-cohesion": "off",
        "react/only-export-components": "off",
      },
    },
    {
      files: ["tests/**/*.ts"],
      plugins: ["node"],
      env: { es2024: true, "shared-node-browser": false, node: true },
      rules: { "import/no-nodejs-modules": "off", "no-restricted-globals": "off" },
    },
  ],
});
