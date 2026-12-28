# `useOverflowMeasure`

Counts how many items of a row fit their container, from the widths they really have, so that the others can move into a menu. Internal hook located at `packages/ui/src/hooks/use-overflow-measure`.

## Usage

```tsx
import { MeasuredView } from "@voloux/ui/primitives";

import { useOverflowMeasure } from "./index.js";

export function Example({ labels }: { readonly labels: readonly string[] }) {
  const { visibleCount, isTight, measureContainer, measureItem } = useOverflowMeasure({
    itemKeys: labels,
    gap: 8,
    overflowButtonWidth: 40,
  });
  return (
    <MeasuredView onMeasure={measureContainer} style={{ display: "flex", gap: 8 }}>
      {labels.slice(0, visibleCount).map((label) => (
        <MeasuredView
          key={label}
          onMeasure={(rect) => {
            measureItem(label, rect);
          }}
          style={{ flexShrink: isTight ? 1 : 0 }}
        >
          {label}
        </MeasuredView>
      ))}
      {visibleCount < labels.length ? <button type="button">More</button> : null}
    </MeasuredView>
  );
}
```

## Parameters and Return Value

| Parameter                     | Type                                        | Default     | Description                                                                                                            |
| ----------------------------- | ------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------- |
| `options.itemKeys`            | `readonly string[]`                         | Required    | One key per item, in the order in which they are kept. Name what the item shows, so that a new label is measured again |
| `options.fixedKeys`           | `readonly string[]`                         | `[]`        | Keys of measured elements that always stay next to the items                                                           |
| `options.fixedWidth`          | `number`                                    | `0`         | The room of everything else in the container: padding, gaps, and parts of a known size                                 |
| `options.gap`                 | `number`                                    | Required    | The gap between two items                                                                                              |
| `options.overflowButtonWidth` | `number`                                    | Required    | The width of the button that opens the items that do not fit                                                           |
| `options.minimumItemWidth`    | `number`                                    | `undefined` | How narrow the first item may get before it joins the others behind the button. By default, it always stays            |
| `visibleCount`                | `number`                                    | None        | How many items fit. At least one, unless `minimumItemWidth` is set                                                     |
| `isTight`                     | `boolean`                                   | None        | Whether even the first item is too wide, so that it has to shrink                                                      |
| `measureContainer`            | `(rect: BoundingRect) => void`              | None        | For the `onMeasure` of a `MeasuredView` as wide as the room there is                                                   |
| `measureItem`                 | `(key: string, rect: BoundingRect) => void` | None        | For the `onMeasure` of a `MeasuredView` around an item, or around a fixed element                                      |

_Source: `packages/ui/src/hooks/use-overflow-measure/use_overflow_measure.ts`._

## Responsibilities

- **Real widths:** Translations, fonts, and text sizes change how wide a label is, so nothing is estimated. Until each item has been measured, all of them count as visible.
- **Hidden items:** An item that moved into the menu keeps its last width, which tells when there is room for it again.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
