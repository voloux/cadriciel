# `useKeyboardShortcut`

Registers single-key, modifier, and sequential chord shortcuts while ignoring editable input targets unless opted in. Exported from `@voloux/ui`.

## Usage

```tsx
import { useKeyboardShortcut } from "@voloux/ui";

export function Example() {
  const result = useKeyboardShortcut({ combo: "Mod+K", onTrigger: () => {} });
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type              | Default  | Description                               |
| ------------ | ----------------- | -------- | ----------------------------------------- |
| `options`    | `ShortcutOptions` | Required | Configuration options object for the hook |
| Return value | `void`            | None     | Value returned by `useKeyboardShortcut`   |

_Source: `packages/ui/src/hooks/use-keyboard-shortcut/use_keyboard_shortcut.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.interaction.shortcuts` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
