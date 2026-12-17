# `useFocusVisibleModality`

Evaluates whether keyboard focus rings render according to input modality and `config.interaction.focusRing.visibility`. Internal hook located at `packages/ui/src/hooks/use-focus-visible-modality`.

## Usage

```tsx
import { useFocusVisibleModality } from "./index.js";

export function Example() {
  const result = useFocusVisibleModality("keyboard-only");
  return <pre>{String(result !== undefined)}</pre>;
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
