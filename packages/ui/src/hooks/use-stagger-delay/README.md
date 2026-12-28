# `useStaggerDelay`

Computes staggered entrance animation delays scaled by active motion duration settings. Internal hook located at `packages/ui/src/hooks/use-stagger-delay`.

## Usage

```tsx
import { useStaggerDelay } from "./index.js";

/** Rows that appear one after the other. */
export function Example({ index, label }: { readonly index: number; readonly label: string }) {
  const animationDelay = useStaggerDelay(index, { maxMs: 240, stepMs: 30 });
  return <li style={{ animation: "fade-in 200ms both", animationDelay }}>{label}</li>;
}
```

## Parameters and Return Value

| Parameter    | Type                  | Default     | Description                                          |
| ------------ | --------------------- | ----------- | ---------------------------------------------------- |
| `index`      | `number`              | Required    | Zero-based item index used to compute stagger offset |
| `options`    | `StaggerDelayOptions` | `undefined` | Configuration options object for the hook            |
| Return value | `string`              | None        | Value returned by `useStaggerDelay`                  |

_Source: `packages/ui/src/hooks/use-stagger-delay/use_stagger_delay.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
