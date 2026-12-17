# `useOverflowMeasure`

Measures container width via `ResizeObserver` to partition visible items from overflow items dynamically. Internal hook located at `packages/ui/src/hooks/use-overflow-measure`.

## Usage

```tsx
import { useOverflowMeasure } from "./index.js";

export function Example() {
  const result = useOverflowMeasure(0);
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type                                                                       | Default  | Description                               |
| ------------ | -------------------------------------------------------------------------- | -------- | ----------------------------------------- |
| `options`    | `{ readonly containerRef: RefObject<unknown>; readonly itemCount: numb...` | Required | Configuration options object for the hook |
| Return value | `number`                                                                   | None     | Value returned by `useOverflowMeasure`    |

_Source: `packages/ui/src/hooks/use-overflow-measure/use_overflow_measure.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
