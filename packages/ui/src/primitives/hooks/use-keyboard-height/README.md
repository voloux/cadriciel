# `useKeyboardHeight`

Tracks on-screen virtual keyboard inset height on mobile web and React Native viewports. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { useKeyboardHeight } from "@voloux/ui/primitives";

export function Example() {
  const result = useKeyboardHeight();
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type     | Default | Description                           |
| ------------ | -------- | ------- | ------------------------------------- |
| None         | `void`   | None    | Takes zero parameters                 |
| Return value | `number` | None    | Value returned by `useKeyboardHeight` |

_Source: `packages/ui/src/primitives/hooks/use-keyboard-height/use_keyboard_height.web.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
