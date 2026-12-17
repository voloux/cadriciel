# `useAdaptivePresentation`

Resolves whether overlays present as web floating panels or native-style sheets based on viewport width and configuration. Internal hook located at `packages/ui/src/hooks/use-adaptive-presentation`.

## Usage

```tsx
import { useAdaptivePresentation } from "./index.js";

export function Example() {
  const result = useAdaptivePresentation();
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type                       | Default | Description                                 |
| ------------ | -------------------------- | ------- | ------------------------------------------- |
| None         | `void`                     | None    | Takes zero parameters                       |
| Return value | `AdaptivePresentationMode` | None    | Value returned by `useAdaptivePresentation` |

_Source: `packages/ui/src/hooks/use-adaptive-presentation/use_adaptive_presentation.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.layout.adaptivePresentation` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
