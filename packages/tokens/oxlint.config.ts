import { createLintConfig } from "@voloux/style/oxlint";

export default createLintConfig({
  target: "base",
  root: false,
  strictArchitecture: true,
  overrides: [
    {
      files: ["tests/**/*.ts"],
      plugins: ["node"],
      env: { es2024: true, "shared-node-browser": false, node: true },
      rules: { "import/no-nodejs-modules": "off", "no-restricted-globals": "off" },
    },
  ],
});
