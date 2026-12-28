# `@voloux/ui` Tokens Subsystem

Compiles resolved `VolouxConfig` objects into `OKLCH` tonal ramps, dual `WCAG` and `APCA` contrast audits, Web `CSS`, Tailwind themes, and React Native token modules. Entrypoint: `@voloux/ui/tokens`.

## Usage

```ts
import {
  ColorSpaceController,
  ContrastAuditController,
  ContrastGuardModel,
  MotionCssVarsView,
} from "@voloux/ui/tokens";
```

## Exports and Scope

| Item                        | Role       |
| --------------------------- | ---------- |
| `ColorSpaceController`      | Controller |
| `ComponentTokenCssVarsView` | View       |
| `ContrastAuditController`   | Controller |
| `ContrastGuardModel`        | Model      |
| `CornerRadiusResolver`      | Resolver   |
| `FocusRingCssVarsView`      | View       |
| `MotionCssVarsView`         | View       |
| `NativeTokenModuleView`     | View       |
| `OklchColorModel`           | Model      |
| `RuntimeCssView`            | View       |
| `TailwindThemeCssView`      | View       |
| `TextScaleResolver`         | Resolver   |
| `TokenCompilerController`   | Controller |
| `TokenSetModel`             | Model      |
| `TonalFillResolver`         | Resolver   |
| `WebCssView`                | View       |

_Source: `packages/ui/src/tokens/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ContrastGuardModel`, `OklchColorModel`, `TokenSetModel`, behavior in `ColorSpaceController`, `ContrastAuditController`, `TokenCompilerController`, fills that follow the surface in `TonalFillResolver`, radii that leave the content of a box alone in `CornerRadiusResolver`, sizes that follow the text in `TextScaleResolver`, and output serialization in `ComponentTokenCssVarsView`, `FocusRingCssVarsView`, `MotionCssVarsView`, `NativeTokenModuleView`, `RuntimeCssView`, `TailwindThemeCssView`, `WebCssView` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.color.border`, `config.color.borderStrong`, `config.color.brand`, `config.color.canvas`, `config.color.chromaScale`, `config.color.contrast` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
