# `NoJitterLabel`

`NoJitterLabel` renders a shared internal UI building block for `@voloux/ui`. Internal module consumed by higher-level `@voloux/ui` components.

## Usage

```tsx
import { NoJitterLabel } from "../../index.js";

export function Example({ isActive }: { readonly isActive: boolean }) {
  return (
    <span style={{ fontWeight: isActive ? 600 : 400 }}>
      <NoJitterLabel active={isActive} label="Inbox" reserveWeight={600} />
    </span>
  );
}
```

## Public Exports

| Export          | Role                                         |
| --------------- | -------------------------------------------- |
| `NoJitterLabel` | Exported runtime symbol from `NoJitterLabel` |

_Source: `packages/ui/src/shared/components/no-jitter-label/index.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
