# `@voloux/ui` Hooks Subsystem

Provides twenty-seven interaction, gesture, positioning, overflow, focus, and disclosure hooks, exporting ten public interaction hooks at the package root. Entrypoint: `@voloux/ui`.

## Usage

```tsx
import { useDoubleTap, useKeyboardShortcut, useLongPress } from "@voloux/ui";
```

## Exports and Scope

| Item                      | Role                              |
| ------------------------- | --------------------------------- |
| `useActiveOptionScroll`   | Internal hook                     |
| `useAdaptivePresentation` | Internal hook                     |
| `useAnchoredPanel`        | Internal hook                     |
| `useBodyScrollLock`       | Internal hook                     |
| `useContentFit`           | Internal hook                     |
| `useControlledOpen`       | Internal hook                     |
| `useDoubleTap`            | Public root export (`@voloux/ui`) |
| `useFloatingPosition`     | Internal hook                     |
| `useFocusRecovery`        | Public root export (`@voloux/ui`) |
| `useFocusVisibleModality` | Internal hook                     |
| `useKeyboardShortcut`     | Public root export (`@voloux/ui`) |
| `useLongPress`            | Public root export (`@voloux/ui`) |
| `useMagneticHover`        | Internal hook                     |
| `useNarrowContainer`      | Internal hook                     |
| `useOpeningPress`         | Internal hook                     |
| `useOptionWindow`         | Internal hook                     |
| `useOverflowMeasure`      | Internal hook                     |
| `usePanelEscape`          | Internal hook                     |
| `usePinchPanZoom`         | Public root export (`@voloux/ui`) |
| `usePressRipple`          | Internal hook                     |
| `usePullToRefresh`        | Public root export (`@voloux/ui`) |
| `useResizeHandle`         | Public root export (`@voloux/ui`) |
| `useScrubDrag`            | Public root export (`@voloux/ui`) |
| `useShakeOnInvalid`       | Internal hook                     |
| `useStaggerDelay`         | Internal hook                     |
| `useSwipeGesture`         | Public root export (`@voloux/ui`) |
| `useTactileFeedback`      | Public root export (`@voloux/ui`) |

_Source: `packages/ui/src/hooks/*/index.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
