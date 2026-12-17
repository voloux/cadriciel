[Voloux Documentation Hub](../../docs/README.md) / [UI Library](../../docs/ui/README.md) / UI Builder Workbench

# `@voloux/ui-builder`

`@voloux/ui-builder` is the private Next.js `16.5.1` and React `19.3.1` interactive design-system workbench for `@voloux/ui`. It lets engineers edit every `voloux.config.json` axis in real time, preview changes across a multi-section enterprise application layout, inspect compiled tokens, and audit WCAG and APCA contrast before exporting configuration JSON.

## Prerequisites and Commands

Install workspace dependencies from the repository root (`pnpm install`) and build `@voloux/ui` before starting the Next.js server.

| Command                                            | Root Shorthand          | Purpose                                                          |
| -------------------------------------------------- | ----------------------- | ---------------------------------------------------------------- |
| `pnpm --filter @voloux/ui-builder run dev`         | `pnpm ui-builder`       | Starts the Next.js development server on `http://localhost:3000` |
| `pnpm --filter @voloux/ui-builder run build`       | `pnpm build-ui-builder` | Runs `tsc --noEmit` followed by `next build`                     |
| `pnpm --filter @voloux/ui-builder run start`       | —                       | Serves the compiled production Next.js build on port `3000`      |
| `pnpm --filter @voloux/ui-builder run check-types` | `pnpm check-types`      | Typechecks both application sources and `tests/tsconfig.json`    |
| `pnpm --filter @voloux/ui-builder run test`        | `pnpm test`             | Runs `tests/ui_builder_coverage.test.ts` via `node:test`         |

_Source: `apps/ui-builder/package.json` and root `package.json`._

## Module Architecture

`apps/ui-builder/src/components/` follows the `@voloux/quality` MVC module structure (`components/`, `controllers/`, `models/`, `constants/`, `types/`):

| Module Group                  | Modules                                                                                                                                                                                   | Responsibility                                                                               |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Shell and state               | `ui-builder-app`, `preview-website`                                                                                                                                                       | Root configuration state, `VolouxProvider` wiring, and responsive preview frame              |
| Configuration controls        | `config-sidebar`, `config-control-row`, `config-json-audit-panel`                                                                                                                         | Interactive axis controls, live `voloux.config.json` import/export, and contrast audit panel |
| Live preview surface sections | `site-hero-section`, `site-workspace-section`, `site-operations-section`, `site-planning-section`, `site-collaboration-section`, `site-media-docs-section`, `site-forms-settings-section` | Exercises all 12 `@voloux/ui` component domains under the active configuration in real time  |

_Source: `apps/ui-builder/src/components/` directory layout._

## Verification Gate

`tests/ui_builder_coverage.test.ts` validates workbench component coverage and configuration wiring. Run `pnpm --filter @voloux/ui-builder run check-types`, `pnpm --filter @voloux/ui-builder run test`, and `pnpm build-ui-builder` after modifying workbench modules.
