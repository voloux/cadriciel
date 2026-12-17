# `VolouxI18nProvider`

`VolouxI18nProvider` renders a internationalization context provider for `@voloux/ui`. Exported from `@voloux/ui/i18n`.

## Usage

```tsx
import { VolouxI18nProvider } from "@voloux/ui/i18n";

export function Example() {
  return <VolouxI18nProvider />;
}
```

## Public Exports

| Export               | Role                                              |
| -------------------- | ------------------------------------------------- |
| `VolouxI18nProvider` | Exported runtime symbol from `VolouxI18nProvider` |

_Source: `packages/ui/src/i18n/components/voloux-i18n-provider/index.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
