# `useColorScheme`

Returns the active resolved color scheme (`light` or `dark`) from `VolouxProvider`. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { useColorScheme } from "@voloux/ui/surface";

export function Example() {
  const result = useColorScheme();
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type                | Default | Description                        |
| ------------ | ------------------- | ------- | ---------------------------------- |
| None         | `void`              | None    | Takes zero parameters              |
| Return value | `"light" \| "dark"` | None    | Value returned by `useColorScheme` |

_Source: `packages/ui/src/surface/hooks/use-color-scheme/use_color_scheme.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
