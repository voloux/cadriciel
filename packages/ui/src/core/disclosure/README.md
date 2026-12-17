# Core Module: `Disclosure`

Manages headless open-close disclosure state and cancellable `OpenChangeDetails` event descriptors. Exported from `@voloux/ui/core`.

## Usage

```ts
import { DisclosureController, DisclosureModel, createOpenChangeDetails } from "@voloux/ui/core";
```

## Public Exports

| Export                    | Category   |
| ------------------------- | ---------- |
| `DisclosureController`    | Controller |
| `DisclosureModel`         | Model      |
| `createOpenChangeDetails` | Utility    |

_Source: `packages/ui/src/core/disclosure/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `DisclosureModel` and behavior in `DisclosureController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
