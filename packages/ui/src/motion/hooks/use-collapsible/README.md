# `useCollapsible`

Coordinates animated grid-row height expansion, unmount deferral, and reduced-motion transitions for collapsible regions. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { useState } from "react";

import { Button } from "@voloux/ui";
import { useCollapsible } from "@voloux/ui/motion";

export function Example() {
  const [isOpen, setIsOpen] = useState(false);
  const { containerStyle, innerStyle, isMounted } = useCollapsible({ open: isOpen });
  return (
    <div>
      <Button
        ariaExpanded={isOpen}
        onPress={() => {
          setIsOpen(!isOpen);
        }}
      >
        Details
      </Button>
      {isMounted ? (
        <div style={containerStyle}>
          <div style={innerStyle}>Arrives on Tuesday between 9 and 12.</div>
        </div>
      ) : null}
    </div>
  );
}
```

## Parameters and Return Value

| Parameter    | Type                 | Default  | Description                               |
| ------------ | -------------------- | -------- | ----------------------------------------- |
| `options`    | `CollapsibleOptions` | Required | Configuration options object for the hook |
| Return value | `CollapsibleResult`  | None     | Value returned by `useCollapsible`        |

_Source: `packages/ui/src/motion/hooks/use-collapsible/use_collapsible.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
