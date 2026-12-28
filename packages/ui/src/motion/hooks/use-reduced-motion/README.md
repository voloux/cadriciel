# `useReducedMotion`

Tells whether to leave out spatial motion across Web, Native, and Electron. Exported from `@voloux/ui/motion`.

Returns `true` when the operating system prefers reduced motion, and also when the configuration of the surrounding `<VolouxProvider>` asks for it with `motion.reducedMotion: "fade"`, `motion.reducedMotion: "instant"`, or `motion.durationScale: 0`.

## Usage

```tsx
import { useReducedMotion } from "@voloux/ui/motion";

export function Example() {
  const isReduced = useReducedMotion();
  return <video autoPlay={!isReduced} controls={isReduced} loop muted src="/intro.mp4" />;
}
```

## Parameters and Return Value

| Parameter            | Type      | Default | Description                                                                     |
| -------------------- | --------- | ------- | ------------------------------------------------------------------------------- |
| `options.systemOnly` | `boolean` | `false` | Reports only the system preference and leaves out the surrounding configuration |
| Return value         | `boolean` | None    | `true` when spatial motion should be left out                                   |

_Source: `packages/ui/src/motion/hooks/use-reduced-motion/use_reduced_motion.web.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
