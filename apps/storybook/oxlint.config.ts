import { LintConfigController } from "@voloux/quality/oxlint";

export default LintConfigController.create({
  target: "web-react",
  root: false,
  preset: "voloux",
  architecture: { groupedContainers: ["src/components"] },
  ignores: ["storybook-static/**"],
  overrides: [
    {
      files: ["**/*.stories.{ts,tsx}", ".storybook/**/*.{ts,tsx}"],
      rules: {
        "import/no-default-export": "off",
        "voloux/single-declaration-per-file": "off",
        "voloux/file-matches-export": "off",
        "voloux/folder-role-cohesion": "off",
        "voloux/mvc-architecture": "off",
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
