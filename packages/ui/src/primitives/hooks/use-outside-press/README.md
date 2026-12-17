# `useOutsidePress`

Invokes a dismissal callback on pointer presses outside one or more target refs, honoring `overlayOutsidePressMode`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { useOutsidePress } from "@voloux/ui/primitives";

export function Example() {
  const result = useOutsidePress({ current: null }, () => {}, true);
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter        | Type                                                                        | Default     | Description                                                      |
| ---------------- | --------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------- |
| `ref`            | `RefObject<unknown> \| ReadonlyArray<RefObject<unknown>>`                   | Required    | Element reference observed by the hook                           |
| `onOutsidePress` | `()`                                                                        | `> void`    | Callback invoked when a pointer press occurs outside target refs |
| `enabled`        | `unknown`                                                                   | `true`      | Activates or suspends hook listeners and timers when toggled     |
| `options`        | `{ readonly mode?: "pass-through" \| "consume"; readonly isModal?: bool...` | `undefined` | Configuration options object for the hook                        |
| Return value     | `void`                                                                      | None        | Value returned by `useOutsidePress`                              |

_Source: `packages/ui/src/primitives/hooks/use-outside-press/use_outside_press.web.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.interaction.overlayOutsidePressMode` from the active `VolouxProvider` context.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
