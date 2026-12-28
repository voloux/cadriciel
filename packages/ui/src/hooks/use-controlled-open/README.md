# `useControlledOpen`

Coordinates controlled and uncontrolled disclosure state with cancellable `OpenChangeDetails` dispatch. Internal hook located at `packages/ui/src/hooks/use-controlled-open`.

## Usage

```tsx
import { useControlledOpen } from "./index.js";

import type { OpenChangeDetails } from "@voloux/ui/core";

/** Works with `open` and `onOpenChange` from the outside, and also without them. */
export function Example(props: {
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean, details?: OpenChangeDetails) => void;
}) {
  const { open, setOpen } = useControlledOpen({
    componentName: "Example",
    onOpenChange: props.onOpenChange,
    open: props.open,
  });
  return (
    <button
      aria-expanded={open}
      onClick={(event) => {
        setOpen(!open, "trigger-press", event);
      }}
      type="button"
    >
      {open ? "Hide details" : "Show details"}
    </button>
  );
}
```

## Parameters and Return Value

| Parameter    | Type                                                                       | Default                   | Description                               |
| ------------ | -------------------------------------------------------------------------- | ------------------------- | ----------------------------------------- |
| `options`    | `{ readonly componentName: string; readonly open: boolean; readonly de...` | `> void) \| undefined; }` | Configuration options object for the hook |
| Return value | ``                                                                         | None                      | Value returned by `useControlledOpen`     |

_Source: `packages/ui/src/hooks/use-controlled-open/use_controlled_open.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
