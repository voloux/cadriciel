# `useKeyboardShortcut`

Registers single-key, modifier, and sequential chord shortcuts while ignoring editable input targets unless opted in. Exported from `@voloux/ui`.

## Usage

```tsx
import { useState } from "react";

import { CommandPalette, useKeyboardShortcut } from "@voloux/ui";

const ITEMS = [{ id: "new", label: "New project" }];

export function Example() {
  const [isOpen, setIsOpen] = useState(false);
  useKeyboardShortcut({
    combo: "Mod+K",
    handler: () => {
      setIsOpen(true);
    },
  });
  return <CommandPalette items={ITEMS} onOpenChange={setIsOpen} open={isOpen} />;
}
```

## Parameters and Return Value

| Parameter    | Type              | Default  | Description                               |
| ------------ | ----------------- | -------- | ----------------------------------------- |
| `options`    | `ShortcutOptions` | Required | Configuration options object for the hook |
| Return value | `void`            | None     | Value returned by `useKeyboardShortcut`   |

_Source: `packages/ui/src/hooks/use-keyboard-shortcut/use_keyboard_shortcut.ts`._

## Combinations

| `combo`         | Runs `handler` when                                                                |
| --------------- | ---------------------------------------------------------------------------------- |
| `"Mod+K"`       | `Cmd+K` is pressed on Apple devices, `Ctrl+K` everywhere else                      |
| `"Shift+Alt+P"` | All these keys are held together. `Ctrl` and `Meta` can be asked for by name, too  |
| `"g i"`         | `G` and then `I` are pressed, within `config.interaction.shortcuts.chordTimeoutMs` |
| `"/"` or `"?"`  | The sign is typed, also on keyboards that need `Shift` for it                      |
| `"Escape"`      | The key with this name is pressed. `"Space"` stands for the space bar              |

The letter that a key types counts, so shortcuts follow layouts such as Dvorak. Keyboards without Latin letters use the key in the same place. While someone types in a field, only combinations with `Mod` run, unless `allowInEditable` is `true`. A press runs one shortcut: the newest one of the topmost open dialog.

## Responsibilities

- **Configuration integration:** Reads `config.interaction.shortcuts` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
