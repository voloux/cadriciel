# `@voloux/ui` Surface Subsystem

Implements `VolouxProvider`, `SurfaceFrame`, `InteractiveSurface`, `ThemeController`, `SurfaceRecipeController`, `ScopedCssVarsView`, and fourteen theme/environment hooks. Entrypoint: `@voloux/ui/surface`.

## Usage

```ts
import {
  BreakpointController,
  BreakpointModel,
  ConcentricRadiusContext,
  InheritedTextStyleContext,
} from "@voloux/ui/surface";
```

## Exports and Scope

| Item                           | Role                                          |
| ------------------------------ | --------------------------------------------- |
| `BreakpointController`         | Controller                                    |
| `BreakpointModel`              | Model                                         |
| `ConcentricRadiusContext`      | React context                                 |
| `InheritedTextStyleContext`    | React context                                 |
| `InteractiveSurface`           | Component or class                            |
| `InteractiveSurfaceController` | Controller                                    |
| `InteractiveSurfaceModel`      | Model                                         |
| `LiveAnnouncerContext`         | React context                                 |
| `LiveAnnouncerRegion`          | Component or class                            |
| `NativeSurfaceStyleNormalizer` | Component or class                            |
| `ScopedCssVarsView`            | View                                          |
| `SurfaceFrame`                 | Component or class                            |
| `SurfaceFrameController`       | Controller                                    |
| `SurfaceFrameModel`            | Model                                         |
| `SurfaceRecipeController`      | Controller                                    |
| `SurfaceRecipeModel`           | Model                                         |
| `ThemeController`              | Controller                                    |
| `ThemeInitScriptView`          | View                                          |
| `ThemeModel`                   | Model                                         |
| `VolouxContext`                | React context                                 |
| Additional exports             | 24 additional symbols in the subsystem barrel |

_Source: `packages/ui/src/surface/index.web.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `BreakpointModel`, `InteractiveSurfaceModel`, `SurfaceFrameModel`, `SurfaceRecipeModel`, `ThemeModel`, `VolouxProviderModel`, behavior in `BreakpointController`, `InteractiveSurfaceController`, `SurfaceFrameController`, `SurfaceRecipeController`, `ThemeController`, `VolouxProviderController`, and output serialization in `ScopedCssVarsView`, `ThemeInitScriptView` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.color.darkModel`, `config.color.hueTintedNeutrals`, `config.defaults.tokens`, `config.geometry.borderRadiusCap`, `config.geometry.concentricRadius`, `config.geometry.concentricRadiusFloor` from the active `VolouxProvider` context.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
