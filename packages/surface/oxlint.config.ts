import { createLintConfig } from "@voloux/style/oxlint";

export default createLintConfig({
  target: "universal-react",
  root: false,
  strictArchitecture: true,
  overrides: [
    {
      files: ["tests/**/*.{ts,tsx}"],
      plugins: ["node"],
      env: { es2024: true, node: true },
      rules: { "import/no-nodejs-modules": "off", "no-restricted-globals": "off" },
    },
  ],
});
