import { createLintConfig, nodeConfig } from "@voloux/style/oxlint";

export default createLintConfig({
  target: "base",
  root: true,
  overrides: [
    {
      files: [
        "internal/style/src/cli.ts",
        "internal/style/src/presets/base.ts",
        "internal/style/bin/**/*.{js,mjs}",
        "internal/style/tests/**/*.{ts,mts}",
      ],
      plugins: ["node"],
      env: { es2024: true, "shared-node-browser": false, node: true },
      ...(nodeConfig.rules !== undefined ? { rules: nodeConfig.rules } : {}),
    },
    { files: ["internal/style/src/plugin.ts"], rules: { "import/no-default-export": "off" } },
  ],
});
