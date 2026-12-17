[Voloux Documentation Hub](../../docs/README.md) / [UI Library](../../docs/ui/README.md) / Storybook Workbench

# `@voloux/storybook`

`@voloux/storybook` is the private Storybook 11 workbench and interactive documentation portal for `@voloux/ui`. It renders all 126 components across 12 domains, hosts six narrative MDX documentation guides, and ships branded under the Voloux Uniform light theme.

## Prerequisites and Commands

Run workspace installation from the repository root (`pnpm install`) and ensure `@voloux/ui` has been built (`pnpm --filter @voloux/ui run build`) before launching Storybook.

| Command                                               | Root Shorthand         | Purpose                                                                     |
| ----------------------------------------------------- | ---------------------- | --------------------------------------------------------------------------- |
| `pnpm --filter @voloux/storybook run storybook`       | `pnpm storybook`       | Starts the local Storybook development server on `http://localhost:6006`    |
| `pnpm --filter @voloux/storybook run build-storybook` | `pnpm build-storybook` | Compiles the static Storybook bundle into `apps/storybook/storybook-static` |
| `pnpm --filter @voloux/storybook run build`           | `pnpm build`           | Runs strict TypeScript typechecking (`tsc --noEmit`) for the Storybook app  |
| `pnpm --filter @voloux/storybook run check-types`     | `pnpm check-types`     | Typechecks both application stories and `tests/tsconfig.json`               |
| `pnpm --filter @voloux/storybook run test`            | `pnpm test`            | Runs `tests/storybook_coverage.test.ts` via `node:test`                     |

_Source: `apps/storybook/package.json` and root `package.json`._

## Branding and Theme Architecture

Storybook loads the Voloux Uniform light design profile at both the manager shell and story preview layers:

- **Manager chrome:** `.storybook/manager.ts` and `.storybook/manager-head.html` apply the Voloux light palette, typography, and official brand mark (`public/voloux-logo.svg`).
- **Preview decorator:** `.storybook/preview.tsx` and `.storybook/preview-head.html` wrap every story in `<VolouxProvider>` wired to live toolbar controls for preset, color scheme, density, contrast mode, motion profile, writing direction (`ltr`/`rtl`), and backdrop mode.

## Story and Documentation Layout

Storybook organizes narrative documentation and interactive component stories under `src/stories/`:

- **Overview MDX guides (`src/stories/overview/*.mdx`):** Six executive guides covering `welcome.mdx`, `using-the-library.mdx`, `foundations-and-tokens.mdx`, `configuration-and-cli.mdx`, `architecture-and-presets.mdx`, and `accessibility-and-contrast.mdx`.
- **Interactive engineering labs (`src/stories/overview/*.stories.tsx`):** Six workbench suites (`AllComponentsGallery`, `ConfigurationPlayground`, `DesignTokensMatrix`, `MotionPhysicsLab`, `AdvancedInteractionsLab`, and `ProductShowcases`).
- **Component domains (`src/stories/<domain>/*.stories.tsx`):** Twelve folders mirroring `@voloux/ui`'s domain barrels (`actions`, `collections`, `feedback`, `forms`, `layout`, `media`, `navigation`, `overlays`, `selection`, `surfaces`, `temporal`, and `typography`).

## Verification Gate

`tests/storybook_coverage.test.ts` verifies story coverage across all exported `@voloux/ui` components, validates overview documentation structure, and prevents regressions whenever new components or configuration options land in `packages/ui`. Run `pnpm --filter @voloux/storybook run test` and `pnpm build-storybook` after updating stories or MDX files.
