import { LintConfigController } from "@voloux/style/oxlint";

export default LintConfigController.create({
  target: "node",
  root: false,
  strictArchitecture: true,
  overrides: [
    {
      files: ["src/contracts/**/*.ts"],
      rules: {
        "import/no-nodejs-modules": "error",
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/control-plane/**",
                  "**/control-plane",
                  "**/model-gateway/**",
                  "**/model-gateway",
                  "**/interaction/**",
                  "**/interaction",
                  "**/execution/**",
                  "**/execution",
                  "**/knowledge-memory/**",
                  "**/knowledge-memory",
                  "**/capabilities/**",
                  "**/capabilities",
                  "**/security-compliance/**",
                  "**/security-compliance",
                  "**/observability-eval/**",
                  "**/observability-eval",
                  "**/operations/**",
                  "**/operations",
                  "**/conformance/**",
                  "**/conformance",
                  "**/cli/**",
                  "**/cli",
                ],
                message:
                  "Universal contracts must remain pure ES2024 with zero plane or vendor SDK imports.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/security-compliance/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/control-plane/**",
                  "**/control-plane",
                  "**/model-gateway/**",
                  "**/model-gateway",
                  "**/interaction/**",
                  "**/interaction",
                  "**/execution/**",
                  "**/execution",
                  "**/knowledge-memory/**",
                  "**/knowledge-memory",
                  "**/capabilities/**",
                  "**/capabilities",
                  "**/observability-eval/**",
                  "**/observability-eval",
                  "**/operations/**",
                  "**/operations",
                  "**/conformance/**",
                  "**/conformance",
                  "**/cli/**",
                  "**/cli",
                ],
                message:
                  "Plane 7 (Security & Compliance) must execute deterministically out of band without depending on runtime planes.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/control-plane/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/execution/**",
                  "**/execution",
                  "**/interaction/**",
                  "**/interaction",
                  "**/operations/**",
                  "**/operations",
                  "**/conformance/**",
                  "**/conformance",
                  "**/cli/**",
                  "**/cli",
                ],
                message: "Plane 1 (Control Plane) must not depend on runtime or tooling planes.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/model-gateway/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/execution/**",
                  "**/execution",
                  "**/interaction/**",
                  "**/interaction",
                  "**/knowledge-memory/**",
                  "**/knowledge-memory",
                  "**/capabilities/**",
                  "**/capabilities",
                  "**/operations/**",
                  "**/operations",
                  "**/conformance/**",
                  "**/conformance",
                  "**/cli/**",
                  "**/cli",
                ],
                message:
                  "Plane 2 (Model Gateway) must depend only on contracts and security-compliance.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/knowledge-memory/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/execution/**",
                  "**/execution",
                  "**/interaction/**",
                  "**/interaction",
                  "**/operations/**",
                  "**/operations",
                  "**/conformance/**",
                  "**/conformance",
                  "**/cli/**",
                  "**/cli",
                ],
                message:
                  "Plane 5 (Knowledge & Memory Fabric) must not depend on execution, interaction, or tooling planes.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/capabilities/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/execution/**",
                  "**/execution",
                  "**/operations/**",
                  "**/operations",
                  "**/conformance/**",
                  "**/conformance",
                  "**/cli/**",
                  "**/cli",
                ],
                message:
                  "Plane 6 (Capabilities & Sandbox) must not depend on execution or tooling planes.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/interaction/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/execution/**",
                  "**/execution",
                  "**/operations/**",
                  "**/operations",
                  "**/conformance/**",
                  "**/conformance",
                  "**/cli/**",
                  "**/cli",
                ],
                message:
                  "Plane 3 (Interaction & Media) must not depend on execution or tooling planes.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/observability-eval/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/operations/**",
                  "**/operations",
                  "**/conformance/**",
                  "**/conformance",
                  "**/cli/**",
                  "**/cli",
                ],
                message:
                  "Plane 8 (Observability & Evaluation) must not depend on operations, conformance, or CLI.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["bin/**/*.mjs", "src/cli/**/*.ts"],
      rules: { "no-console": "off", "unicorn/no-process-exit": "off" },
    },
  ],
});
