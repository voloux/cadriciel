# Core Module: `Interaction`

Tracks pointer hover, press, focus-visible, loading, disabled, and input-modality state machines. Exported from `@voloux/ui/core`.

## Usage

```ts
import {
  InputModalityController,
  InputModalityModel,
  InteractionController,
  InteractionModel,
} from "@voloux/ui/core";
```

## Public Exports

| Export                    | Category   |
| ------------------------- | ---------- |
| `InputModalityController` | Controller |
| `InputModalityModel`      | Model      |
| `InteractionController`   | Controller |
| `InteractionModel`        | Model      |

_Source: `packages/ui/src/core/interaction/index.ts`._

## Responsibilities

- **Keyboard next to a resting mouse:** `InputModalityController.isKeyboardActive` and `trackPointer` tell a mouse that moves from content that scrolls under a mouse at rest.
- **Pressed element:** `InputModalityController.getLastPressed` tells what a dialog was opened with in Safari, which does not focus a button that is clicked.
- **Drag or click:** `InputModalityController.getPressDistance` tells how far the pointer has moved since its last press.
- **Architecture and state:** Separates state in `InputModalityModel`, `InteractionModel` and behavior in `InputModalityController`, `InteractionController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
