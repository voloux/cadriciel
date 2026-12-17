# `useSlidingIndicator`

Measures active tab or segment geometry to animate a sliding indicator smoothly across selection changes. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { useSlidingIndicator } from "@voloux/ui/motion";

export function Example() {
  const result = useSlidingIndicator({ activeIndex: 0 });
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type                      | Default  | Description                               |
| ------------ | ------------------------- | -------- | ----------------------------------------- |
| `options`    | `SlidingIndicatorOptions` | Required | Configuration options object for the hook |
| Return value | `SlidingIndicatorResult`  | None     | Value returned by `useSlidingIndicator`   |

_Source: `packages/ui/src/motion/hooks/use-sliding-indicator/use_sliding_indicator.web.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
