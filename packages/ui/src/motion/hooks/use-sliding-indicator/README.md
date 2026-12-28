# `useSlidingIndicator`

Measures active tab or segment geometry to animate a sliding indicator smoothly across selection changes. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { useRef, useState } from "react";

import { useSlidingIndicator } from "@voloux/ui/motion";

const VIEWS = ["Day", "Week", "Month"];

export function Example() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<HTMLButtonElement | null>(null);
  const { indicatorStyle, ready } = useSlidingIndicator({ activeElement: active, containerRef });
  return (
    <div ref={containerRef} style={{ display: "flex", position: "relative" }}>
      {ready ? <span aria-hidden style={{ ...indicatorStyle, background: "#DBEAFE" }} /> : null}
      {VIEWS.map((view) => (
        <button
          key={view}
          onClick={(event) => {
            setActive(event.currentTarget);
          }}
          style={{ background: "none", position: "relative" }}
          type="button"
        >
          {view}
        </button>
      ))}
    </div>
  );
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
