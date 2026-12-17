# Core Module: `Shortcuts`

Parses keyboard shortcut bindings, matches modifiers, and tracks timed multi-key chord sequences. Exported from `@voloux/ui/core`.

## Usage

```ts
import { ShortcutRegistryController, ShortcutRegistryModel } from "@voloux/ui/core";
```

## Public Exports

| Export                       | Category   |
| ---------------------------- | ---------- |
| `ShortcutRegistryController` | Controller |
| `ShortcutRegistryModel`      | Model      |

_Source: `packages/ui/src/core/shortcuts/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ShortcutRegistryModel` and behavior in `ShortcutRegistryController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
