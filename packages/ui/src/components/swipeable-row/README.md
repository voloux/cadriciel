# `SwipeableRow`

`SwipeableRow` renders a gesture-enabled list row revealing semantic leading and trailing actions on horizontal swipe with configurable distance and velocity thresholds. Exported from `@voloux/ui` and `@voloux/ui/collections`.

## Usage

```tsx
import { SwipeableRow } from "@voloux/ui/collections";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <SwipeableRow>Content</SwipeableRow>
    </VolouxProvider>
  );
}
```

## Props

| Name                | Type                                              | Default                                | Description                                                              |
| ------------------- | ------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------ |
| `leadingActions`    | `readonly SwipeAction[]`                          | `EMPTY_SWIPE_ACTIONS`                  | Configures leading actions behavior                                      |
| `trailingActions`   | `readonly SwipeAction[]`                          | `EMPTY_SWIPE_ACTIONS`                  | Configures trailing actions behavior                                     |
| `children`          | `ReactNode`                                       | `undefined`                            | Nested content rendered inside the component                             |
| `thresholdPx`       | `number`                                          | `gesturesConfig.swipeThresholdPx`      | Configures threshold px behavior                                         |
| `velocityThreshold` | `number`                                          | `gesturesConfig.swipeVelocityPxPerSec` | Configures velocity threshold behavior                                   |
| `disabled`          | `boolean`                                         | `undefined`                            | Disables interaction and applies muted visual styling when `true`        |
| `onSwipeCommit`     | `((direction: "positive" \| "negative") => void)` | `undefined`                            | Callback invoked on swipe commit                                         |
| `id`                | `string`                                          | `undefined`                            | Explicit element identifier used for label association and DOM targeting |
| `testId`            | `string`                                          | `undefined`                            | Stable `data-testid` selector for automated tests                        |
| `style`             | `PrimitiveStyle`                                  | `undefined`                            | Inline style overrides merged onto the root element                      |
| `ref`               | `Ref<unknown>`                                    | `undefined`                            | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/swipeable-row/types/swipeable_row_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SwipeableRowModel`, behavior in `SwipeableRowController`, and style resolution in `SwipeableRowStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.gestures`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Layout:** Cuts the content off while that slides, and paints the color of its surroundings behind it, so that no action shows through. At rest, shadows and focus rings of the content reach past the row, unless its `style` gives it round corners.
- **Actions at hand:** A mouse resting on the row shows the actions as buttons at its end. A swiped row and a finger only show the actions behind the row.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
