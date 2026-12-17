# `useProviderTheme`

Structurally memoizes configuration parsing, resolution, system-contrast elevation, and token compilation for `VolouxProvider`. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { useProviderTheme } from "@voloux/ui/surface";

export function Example() {
  const result = useProviderTheme({ preset: "elevated" }, null);
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter             | Type                                  | Default  | Description                                                      |
| --------------------- | ------------------------------------- | -------- | ---------------------------------------------------------------- |
| `input`               | `VolouxConfig \| PartialVolouxConfig` | Required | Full or partial `VolouxConfig` object supplied to the provider   |
| `parent`              | `VolouxContextValue \| null`          | Required | Parent `VolouxContextValue` inherited from an enclosing provider |
| `prefersContrastMore` | `unknown`                             | `false`  | Indicates whether the host system requests higher contrast       |
| Return value          | `ProviderTheme`                       | None     | Value returned by `useProviderTheme`                             |

_Source: `packages/ui/src/surface/hooks/use-provider-theme/use_provider_theme.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
