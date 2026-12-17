# Core Module: `LiveAnnouncer`

Maintains a shared polite and assertive screen-reader announcement queue consumed by `LiveAnnouncerRegion`. Exported from `@voloux/ui/core`.

## Usage

```ts
import { LiveAnnouncerController, LiveAnnouncerModel } from "@voloux/ui/core";
```

## Public Exports

| Export                    | Category   |
| ------------------------- | ---------- |
| `LiveAnnouncerController` | Controller |
| `LiveAnnouncerModel`      | Model      |

_Source: `packages/ui/src/core/live-announcer/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `LiveAnnouncerModel` and behavior in `LiveAnnouncerController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
