# `useKeyboardHeight`

Tracks on-screen virtual keyboard inset height on mobile web and React Native viewports. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { Button } from "@voloux/ui";
import { useKeyboardHeight } from "@voloux/ui/primitives";

/** Keeps the button above the on-screen keyboard. */
export function Example() {
  const keyboardHeight = useKeyboardHeight();
  return (
    <div style={{ bottom: keyboardHeight + 16, position: "fixed", right: 16 }}>
      <Button emphasis="solid">Send</Button>
    </div>
  );
}
```

## Parameters and Return Value

| Parameter    | Type     | Default | Description                           |
| ------------ | -------- | ------- | ------------------------------------- |
| None         | `void`   | None    | Takes zero parameters                 |
| Return value | `number` | None    | Value returned by `useKeyboardHeight` |

_Source: `packages/ui/src/primitives/hooks/use-keyboard-height/use_keyboard_height.web.ts`._

## Responsibilities

- **Closing in one step:** Reports `0` as soon as the keyboard starts to close because no text field has the focus any more, instead of the sizes that Safari reports while it closes.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
