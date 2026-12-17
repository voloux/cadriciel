import { LintConfigController, nodeConfig } from "@voloux/quality/oxlint";

export default LintConfigController.create({
  target: "base",
  root: false,
  preset: "voloux",
  overrides: [
    {
      files: [
        "src/cli/**/*.ts",
        "src/oxlint/constants/plugin_specifier.ts",
        "bin/**/*.{js,mjs}",
        "tests/**/*.{ts,mts}",
      ],
      plugins: ["node"],
      env: { es2024: true, "shared-node-browser": false, node: true },
      ...(nodeConfig.rules !== undefined ? { rules: nodeConfig.rules } : {}),
    },
    {
      files: ["bin/**/*.{js,mjs}", "src/cli/**/*.ts"],
      rules: { "no-console": "off", "unicorn/no-process-exit": "off" },
    },
    { files: ["src/plugin/index.ts"], rules: { "import/no-default-export": "off" } },
  ],
});
