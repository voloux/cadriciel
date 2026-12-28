# `useShakeOnInvalid`

Emits a reduced-motion-safe horizontal shake animation when a field transitions into an invalid state. Internal hook located at `packages/ui/src/hooks/use-shake-on-invalid`.

## Usage

```tsx
import { useReducedMotion } from "@voloux/ui/motion";

import { useShakeOnInvalid } from "./index.js";

export function Example({ isInvalid }: { readonly isInvalid: boolean }) {
  const isReduced = useReducedMotion();
  // An `animation` that runs once each time the value becomes invalid.
  const animation = useShakeOnInvalid(isInvalid, isReduced);
  return <input aria-invalid={isInvalid} aria-label="Code" style={{ animation }} />;
}
```

## Parameters and Return Value

| Parameter       | Type      | Default  | Description                                                 |
| --------------- | --------- | -------- | ----------------------------------------------------------- |
| `invalid`       | `boolean` | Required | Invalid state flag triggering the shake cue on rising edges |
| `reducedMotion` | `boolean` | Required | Bypasses animations and snaps values when `true`            |
| `durationScale` | `unknown` | `1`      | Multiplier scaling animation duration                       |
| Return value    | `string`  | None     | Value returned by `useShakeOnInvalid`                       |

_Source: `packages/ui/src/hooks/use-shake-on-invalid/use_shake_on_invalid.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
