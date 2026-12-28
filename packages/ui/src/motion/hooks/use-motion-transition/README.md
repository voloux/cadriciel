# `useMotionTransition`

Computes duration and easing strings for `CSS` transitions from the active motion profile and reduced-motion state. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { useMotionTransition } from "@voloux/ui/motion";

export function Example({ isSelected }: { readonly isSelected: boolean }) {
  const motion = useMotionTransition();
  return (
    <span
      style={{
        opacity: isSelected ? 1 : 0.6,
        transform: isSelected ? "scale(1.1)" : "none",
        transition: motion.springTransition("transform", "opacity"),
      }}
    >
      ★
    </span>
  );
}
```

## Parameters and Return Value

| Parameter    | Type                     | Default      | Description                                                               |
| ------------ | ------------------------ | ------------ | ------------------------------------------------------------------------- |
| `tier`       | `MotionTier`             | `"standard"` | Surface elevation tier controlling depth, translucency, and backdrop blur |
| Return value | `MotionTransitionResult` | None         | Value returned by `useMotionTransition`                                   |

_Source: `packages/ui/src/motion/hooks/use-motion-transition/use_motion_transition.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
