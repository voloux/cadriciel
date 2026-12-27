# `useSystemScheme`

Subscribes to the operating system light or dark color scheme preference across platforms. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { useSystemScheme } from "@voloux/ui/surface";

export function Example() {
  const scheme = useSystemScheme();
  return <p>Your device uses the {scheme} appearance.</p>;
}
```

## Parameters and Return Value

| Parameter    | Type                | Default | Description                         |
| ------------ | ------------------- | ------- | ----------------------------------- |
| None         | `void`              | None    | Takes zero parameters               |
| Return value | `"light" \| "dark"` | None    | Value returned by `useSystemScheme` |

_Source: `packages/ui/src/surface/hooks/use-system-scheme/use_system_scheme.web.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
