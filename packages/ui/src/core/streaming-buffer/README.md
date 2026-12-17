# Core Module: `StreamingBuffer`

Buffers and flushes incremental token chunks smoothly for streaming message surfaces. Exported from `@voloux/ui/core`.

## Usage

```ts
import { StreamingBufferController, StreamingBufferModel } from "@voloux/ui/core";
```

## Public Exports

| Export                      | Category   |
| --------------------------- | ---------- |
| `StreamingBufferController` | Controller |
| `StreamingBufferModel`      | Model      |

_Source: `packages/ui/src/core/streaming-buffer/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `StreamingBufferModel` and behavior in `StreamingBufferController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
