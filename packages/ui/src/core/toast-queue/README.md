# Core Module: `ToastQueue`

Queues, deduplicates, pauses, and expires transient toast notifications with visible capacity limits. Exported from `@voloux/ui/core`.

## Usage

```ts
import { ToastQueueController, ToastQueueModel } from "@voloux/ui/core";
```

## Public Exports

| Export                 | Category   |
| ---------------------- | ---------- |
| `ToastQueueController` | Controller |
| `ToastQueueModel`      | Model      |

_Source: `packages/ui/src/core/toast-queue/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ToastQueueModel` and behavior in `ToastQueueController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
