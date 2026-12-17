# `@voloux/ui` Shared Subsystem

Hosts internal cross-component style resolvers (`ComponentTokenOverrideResolver`, `InputSurfaceStyleResolver`, `SurfaceEffectsResolver`, `FontWeightStyleResolver`), shared controllers, and slot components. Entrypoint: `internal (packages/ui/src/shared)`.

## Usage

```ts
import { ComponentTokenOverrideResolver, InputSurfaceStyleResolver } from "./index.js";
```

## Exports and Scope

| Item                             | Role                                         |
| -------------------------------- | -------------------------------------------- |
| `AdaptivePresentationController` | Controller                                   |
| `BodyScrollLockController`       | Controller                                   |
| `CodeTokenizer`                  | Component or class                           |
| `ComponentTokenOverrideResolver` | Style resolver                               |
| `DomInteractionController`       | Controller                                   |
| `DoubleTapController`            | Controller                                   |
| `FocusVisibleModalityController` | Controller                                   |
| `FontWeightStyleResolver`        | Style resolver                               |
| `IconSlot`                       | Component or class                           |
| `IconSlotController`             | Controller                                   |
| `IconSlotModel`                  | Model                                        |
| `InputSurfaceStyleResolver`      | Style resolver                               |
| `LongPressController`            | Controller                                   |
| `MagneticHoverController`        | Controller                                   |
| `NoJitterLabel`                  | Component or class                           |
| `PinchPanZoomController`         | Controller                                   |
| `PressRippleController`          | Controller                                   |
| `PullToRefreshController`        | Controller                                   |
| `ResizeHandleController`         | Controller                                   |
| `ScrubDragController`            | Controller                                   |
| Additional exports               | 7 additional symbols in the subsystem barrel |

_Source: `packages/ui/src/shared/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `IconSlotModel`, `TextSlotModel`, behavior in `AdaptivePresentationController`, `BodyScrollLockController`, `DomInteractionController`, `DoubleTapController`, `FocusVisibleModalityController`, `IconSlotController`, `LongPressController`, `MagneticHoverController`, `PinchPanZoomController`, `PressRippleController`, `PullToRefreshController`, `ResizeHandleController`, `ScrubDragController`, `ShakeOnInvalidController`, `StaggerDelayController`, `SwipeGestureController`, `TextSlotController`, and style resolution in `ComponentTokenOverrideResolver`, `FontWeightStyleResolver`, `InputSurfaceStyleResolver`, `SurfaceEffectsResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.defaults.tokens` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
