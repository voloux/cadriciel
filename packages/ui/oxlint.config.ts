import { LintConfigController, nodeConfig } from "@voloux/style/oxlint";

export default LintConfigController.create({
  target: "universal-react",
  root: false,
  strictArchitecture: true,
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
