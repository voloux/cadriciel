# `PressTarget`

`PressTarget` is the button behind the content of a pressable card, and the control behind a label with links. A screen reader treats everything inside a button as plain text, so a card that is a button itself hides its own controls. Internal module consumed by higher-level `@voloux/ui` components.

## Usage

```tsx
import { Box, TextPrimitive } from "@voloux/ui/primitives";

import { PressTarget } from "../../index.js";

export function Example(props: { readonly onOpen: () => void }) {
  return (
    <Box style={{ position: "relative" }}>
      <PressTarget
        ariaLabelledBy="card-title"
        labelText="Quarterly report"
        onPress={props.onOpen}
      />
      <Box style={{ position: "relative" }}>
        <TextPrimitive id="card-title">Quarterly report</TextPrimitive>
      </Box>
    </Box>
  );
}
```

## Public Exports

| Export             | Role                                                             |
| ------------------ | ---------------------------------------------------------------- |
| `PressTarget`      | Covers its container and holds the card's name, focus, and press |
| `PressTargetProps` | Props of `PressTarget`                                           |

_Source: `packages/ui/src/shared/components/press-target/index.ts`._

## Responsibilities

- **Accessibility and keyboard support:** Renders one real button, named by `ariaLabel` or by the elements listed in `ariaLabelledBy`. React Native on iOS cannot point to other elements and reads `labelText` instead.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
