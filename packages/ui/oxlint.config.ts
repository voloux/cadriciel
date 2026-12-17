import { LintConfigController, nodeConfig } from "@voloux/quality/oxlint";

export default LintConfigController.create({
  target: "universal-react",
  root: false,
  preset: "voloux",
  architecture: {
    groupedContainers: [
      "src/components",
      "src/hooks",
      "src/motion/components",
      "src/motion/hooks",
      "src/primitives/components",
      "src/primitives/hooks",
      "src/surface/components",
      "src/surface/hooks",
      "src/i18n/components",
      "src/i18n/hooks",
      "src/core/mvc/hooks",
      "src/shared/components",
    ],
    barrelPatterns: ["src/domains/*.ts"],
  },
  overrides: [
    { files: ["src/cli/**/*.ts", "bin/**/*.mjs"], ...nodeConfig },
    {
      files: ["tests/**/*.ts", "src/**/tests/*.test.ts"],
      plugins: ["node"],
      env: { es2024: true, "shared-node-browser": false, node: true },
      rules: { "import/no-nodejs-modules": "off", "no-restricted-globals": "off" },
    },
  ],
});
