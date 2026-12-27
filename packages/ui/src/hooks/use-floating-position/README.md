# `useFloatingPosition`

Computes collision-aware floating coordinates, `CSS` variables, anchor styles, and preserved exit coordinates during overlay close transitions. Internal hook located at `packages/ui/src/hooks/use-floating-position`.

## Usage

```tsx
import { useFloatingPosition } from "./index.js";

/** Places a tip above a target, or below it where the window leaves no room. */
export function Example({ target }: { readonly target: DOMRect }) {
  const { maxHeight, x, y } = useFloatingPosition({
    anchorRect: target,
    floatingRect: { height: 48, width: 200, x: 0, y: 0 },
    offset: 8,
    open: true,
    placement: "top",
  });
  return (
    <div role="tooltip" style={{ left: x, maxHeight, position: "fixed", top: y, width: 200 }}>
      Saved a minute ago
    </div>
  );
}
```

## Parameters and Return Value

| Parameter              | Type                          | Default  | Description                                                                        |
| ---------------------- | ----------------------------- | -------- | ---------------------------------------------------------------------------------- |
| `options`              | `FloatingPositionHookOptions` | Required | Configuration options object for the hook                                          |
| `options.anchorRect`   | `BoundingRect \| null`        | Required | Place of the anchor in the window, or `null` as long as it is not measured         |
| `options.coversAnchor` | `boolean`                     | `false`  | Lets the popup cover its anchor, so that it can use the whole height of the window |
| Return value           | `FloatingPositionHookResult`  | None     | Position, side, transform origin, and `CSS` variables of the popup                 |
| `result.maxHeight`     | `number`                      | None     | Tallest that the popup may get to stay in the window                               |
| `result.needsScroll`   | `boolean`                     | None     | `true` when the popup is that tall, so that its content has to scroll              |

_Source: `packages/ui/src/hooks/use-floating-position/use_floating_position.ts`._

## Responsibilities

- **Room in the window:** Moves the popup to the opposite side when the requested one has less room. A popup beside its anchor goes below or above when it fits on neither side, as is common on phones.
- **Configuration integration:** Reads `config.layout.anchorPositioning` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
