# Core Module: `Electron`

Bridges desktop native theme, reduced-transparency, window focus, clipboard, and menu capabilities through `ElectronAdapterContext`. Exported from `@voloux/ui/core`.

## Usage

```ts
import {
  ElectronAdapterContext,
  ElectronBridgeController,
  RuntimePlatformModel,
} from "@voloux/ui/core";
```

## Public Exports

| Export                     | Category      |
| -------------------------- | ------------- |
| `ElectronAdapterContext`   | React context |
| `ElectronBridgeController` | Controller    |
| `RuntimePlatformModel`     | Model         |

_Source: `packages/ui/src/core/electron/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `RuntimePlatformModel` and behavior in `ElectronBridgeController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
