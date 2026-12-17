import { LintConfigController } from "@voloux/quality/oxlint";

export default LintConfigController.create({
  target: "node",
  root: false,
  preset: "voloux",
  overrides: [
    {
      files: [
        "src/schema-engine/**/*.ts",
        "src/result-pipeline/**/*.ts",
        "src/domain/**/*.ts",
        "src/ports/**/*.ts",
        "src/api-contract/**/*.ts",
        "src/rpc-client/runtime/**/*.ts",
      ],
      rules: { "import/no-nodejs-modules": "error" },
    },
    {
      files: ["src/ports/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/api-contract/**",
                  "**/api-contract",
                  "**/bootstrap/**",
                  "**/bootstrap",
                  "**/cli/**",
                  "**/cli",
                  "**/config/**",
                  "**/config",
                  "**/conformance/**",
                  "**/conformance",
                  "**/controller/**",
                  "**/controller",
                  "**/crypto/**",
                  "**/crypto",
                  "**/database-cache/**",
                  "**/database-cache",
                  "**/di/**",
                  "**/di",
                  "**/domain/**",
                  "**/domain",
                  "**/execution-context/**",
                  "**/execution-context",
                  "**/infrastructure/**",
                  "**/infrastructure",
                  "**/internal-service/**",
                  "**/internal-service",
                  "**/observability/**",
                  "**/observability",
                  "**/persistence/**",
                  "**/persistence",
                  "**/rpc-client/**",
                  "**/rpc-client",
                  "**/schema-engine/**",
                  "**/schema-engine",
                  "**/service/**",
                  "**/service",
                ],
                message:
                  "Ports must remain pure interface contracts depending only on result-pipeline and ports.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/domain/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/api-contract/**",
                  "**/api-contract",
                  "**/controller/**",
                  "**/controller",
                  "**/service/**",
                  "**/service",
                  "**/internal-service/**",
                  "**/internal-service",
                  "**/persistence/**",
                  "**/persistence",
                  "**/database-cache/**",
                  "**/database-cache",
                  "**/bootstrap/**",
                  "**/bootstrap",
                ],
                message: "Domain modules must remain pure and independent of outer layers.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/api-contract/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/controller/**",
                  "**/controller",
                  "**/service/**",
                  "**/service",
                  "**/internal-service/**",
                  "**/internal-service",
                  "**/persistence/**",
                  "**/persistence",
                  "**/database-cache/**",
                  "**/database-cache",
                  "**/bootstrap/**",
                  "**/bootstrap",
                  "**/domain/**",
                  "**/domain",
                ],
                message:
                  "Layer 1 (API Contract) must depend only on schema-engine and result-pipeline.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/controller/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/internal-service/**",
                  "**/internal-service",
                  "**/persistence/**",
                  "**/persistence",
                  "**/database-cache/**",
                  "**/database-cache",
                ],
                message:
                  "Layer 2 (Controller) must not access InternalServices, Repositories, or Layer 6 Adapters.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/service/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/controller/**",
                  "**/controller",
                  "**/persistence/**",
                  "**/persistence",
                  "**/database-cache/**",
                  "**/database-cache",
                ],
                message:
                  "Layer 3 (Service) must not import Controllers, Layer 5 Repositories, or Layer 6 Adapters.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/internal-service/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/api-contract/**",
                  "**/api-contract",
                  "**/controller/**",
                  "**/controller",
                  "**/service/**",
                  "**/service",
                  "**/database-cache/**",
                  "**/database-cache",
                ],
                message:
                  "Layer 4 (InternalService) must not depend on transport layers or Layer 6 Adapters.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/persistence/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: [
                  "**/api-contract/**",
                  "**/api-contract",
                  "**/controller/**",
                  "**/controller",
                  "**/service/**",
                  "**/service",
                  "**/internal-service/**",
                  "**/internal-service",
                  "**/database-cache/**",
                  "**/database-cache",
                ],
                message:
                  "Layer 5 (Persistence) must depend only on abstract Ports, never Layer 6 Adapters or upper layers.",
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
    {
      files: ["tests/**/*.ts", "src/**/tests/*.test.ts"],
      rules: { "import/no-nodejs-modules": "off", "no-restricted-imports": "off" },
    },
  ],
});
