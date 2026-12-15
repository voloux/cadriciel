import { createLintConfig, nodeConfig } from "@voloux/style/oxlint";

export default createLintConfig({
  target: "universal-react",
  root: false,
  strictArchitecture: true,
  overrides: [
    { files: ["src/cli/**/*.ts", "bin/**/*.mjs"], ...nodeConfig },
    {
      files: ["tests/**/*.ts", "src/components/*/tests/*.test.ts"],
      plugins: ["node"],
      env: { es2024: true, "shared-node-browser": false, node: true },
      rules: { "import/no-nodejs-modules": "off", "no-restricted-globals": "off" },
    },
  ],
});
