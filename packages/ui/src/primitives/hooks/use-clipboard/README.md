# `useClipboard`

Reads and writes clipboard text with platform adapter fallback across Web, Native, and Electron. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { useClipboard } from "@voloux/ui/primitives";

export function Example() {
  const result = useClipboard();
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter      | Type     | Default                                | Description                        |
| -------------- | -------- | -------------------------------------- | ---------------------------------- |
| `resetDelayMs` | `number` | `ClipboardController.DEFAULT_RESET_MS` | Configures reset delay ms behavior |
| Return value   | ``       | None                                   | Value returned by `useClipboard`   |

_Source: `packages/ui/src/primitives/hooks/use-clipboard/use_clipboard.web.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
