# Core Module: `Shortcuts`

Parses keyboard shortcut bindings, matches modifiers, and tracks timed multi-key chord sequences. Exported from `@voloux/ui/core`.

## Usage

```ts
import {
  isBrowserShortcut,
  matchesShortcutKey,
  ShortcutRegistryController,
  ShortcutRegistryModel,
} from "@voloux/ui/core";
```

## Public Exports

| Export                       | Category   |
| ---------------------------- | ---------- |
| `ShortcutRegistryController` | Controller |
| `ShortcutRegistryModel`      | Model      |
| `isBrowserShortcut`          | Utility    |
| `matchesShortcutKey`         | Utility    |

_Source: `packages/ui/src/core/shortcuts/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ShortcutRegistryModel` and behavior in `ShortcutRegistryController` under unidirectional `MVC` layer rules.
- **Keys of the browser:** `isBrowserShortcut` finds the keys that a control should leave to the browser, such as `Alt+ArrowLeft` for the previous page and `Ctrl+0` for the normal zoom.
- **Keyboard layouts:** `matchesShortcutKey` compares a key press with the letter of a shortcut. What the key types counts, and its place on the keyboard where it cannot type Latin letters.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
