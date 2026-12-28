# `useFocusVisibleModality`

Evaluates whether keyboard focus rings render according to input modality and `config.interaction.focusRing.visibility`. Internal hook located at `packages/ui/src/hooks/use-focus-visible-modality`.

## Usage

```tsx
import { useState } from "react";

import { useVolouxConfig } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "./index.js";

export function Example() {
  const config = useVolouxConfig();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const [hasRing, setHasRing] = useState(false);
  return (
    <button
      onBlur={() => {
        setHasRing(false);
      }}
      onFocus={() => {
        setHasRing(shouldShowFocusRing());
      }}
      style={{ outline: hasRing ? "2px solid" : "none" }}
      type="button"
    >
      Continue
    </button>
  );
}
```

## Parameters and Return Value

| Parameter    | Type                         | Default  | Description                                                |
| ------------ | ---------------------------- | -------- | ---------------------------------------------------------- |
| `visibility` | `FocusRingVisibility`        | Required | Focus ring visibility policy (`keyboard-only` or `always`) |
| Return value | `FocusVisibleModalityResult` | None     | Value returned by `useFocusVisibleModality`                |

_Source: `packages/ui/src/hooks/use-focus-visible-modality/use_focus_visible_modality.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
