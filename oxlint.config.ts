import { LintConfigController, nodeConfig } from "@voloux/style/oxlint";

export default LintConfigController.create({
  target: "base",
  root: true,
  strictArchitecture: true,
  overrides: [
    {
      files: [
        "internal/style/src/cli.ts",
        "internal/style/src/cli/**/*.ts",
        "internal/style/src/oxlint/constants/plugin_specifier.ts",
        "internal/style/bin/**/*.{js,mjs}",
        "internal/style/tests/**/*.{ts,mts}",
      ],
      plugins: ["node"],
      env: { es2024: true, "shared-node-browser": false, node: true },
      ...(nodeConfig.rules !== undefined ? { rules: nodeConfig.rules } : {}),
    },
    {
      files: ["internal/style/src/plugin.ts"],
      rules: { "import/no-default-export": "off", "oxc/no-barrel-file": "off" },
    },
    {
      files: ["internal/style/src/{index,oxlint,oxfmt,cli}.ts"],
      rules: { "oxc/no-barrel-file": "off" },
    },
  ],
});
