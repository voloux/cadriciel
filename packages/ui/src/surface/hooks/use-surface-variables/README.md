# `useSurfaceVariables`

Returns the custom properties the nearest surface publishes on the web as plain values: its own color (`--vx-backdrop`) and the neutral and brand fills that stand out from it (`--vx-fill-*` and `--vx-fill-brand-*`). Exported from `@voloux/ui/surface` and `@voloux/ui`.

On the web, read the variables in CSS. The React Native primitives use this hook to resolve `var(--vx-…)` styles, because React Native has no custom properties.

## Usage

```tsx
import { View } from "react-native";

import { useSurfaceVariables } from "@voloux/ui/surface";

export function Placeholder() {
  const variables = useSurfaceVariables();
  return <View style={{ height: 14, backgroundColor: variables["--vx-fill-subtle"] }} />;
}
```

## Return Value

| Key                                              | Type     | Description                                                      |
| ------------------------------------------------ | -------- | ---------------------------------------------------------------- |
| `--vx-backdrop`                                  | `string` | Opaque color of the nearest surface, or of the page              |
| `--vx-fill-subtle`                               | `string` | Resting fill of a quiet shape, such as a chip or a placeholder   |
| `--vx-fill-medium`                               | `string` | Fill of a highlighted shape, and of a plain button while pressed |
| `--vx-fill-strong`                               | `string` | Fill of a pressed shape                                          |
| `--vx-fill-brand-subtle`, `…-medium`, `…-strong` | `string` | The same levels in the brand color, for selected rows            |

Outside a `<VolouxProvider>` the result is empty, and `var(--name, fallback)` styles use their fallback.

_Source: `packages/ui/src/surface/hooks/use-surface-variables/use_surface_variables.ts`._

## Responsibilities

- **Contrast:** The fills are checked against the surface color and against muted text under the active `config.color.contrast` mode.
- **Cross-platform and `SSR` safety:** Reads React context only, so it returns the same values on the server and on every platform.
