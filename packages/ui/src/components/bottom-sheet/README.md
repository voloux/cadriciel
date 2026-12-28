# `BottomSheet`

`BottomSheet` renders a draggable bottom-edge sheet supporting multi-detent snap points, backdrop blur, and persistent modal flows. Exported from `@voloux/ui` and `@voloux/ui/overlays`.

## Usage

```tsx
import { BottomSheet } from "@voloux/ui/overlays";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <BottomSheet>Content</BottomSheet>
    </VolouxProvider>
  );
}
```

## Props

| Name                 | Type                                                     | Default                              | Description                                                              |
| -------------------- | -------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------ |
| `open`               | `boolean`                                                | `undefined`                          | Controlled open visibility state                                         |
| `defaultOpen`        | `boolean`                                                | `undefined`                          | Initial open state for uncontrolled usage                                |
| `onOpenChange`       | `((open: boolean, details?: OpenChangeDetails) => void)` | `undefined`                          | Callback invoked when open state changes, with `OpenChangeDetails`       |
| `detents`            | `readonly number[]`                                      | `undefined`                          | Configures detents behavior                                              |
| `initialDetentIndex` | `number`                                                 | `0`                                  | Configures initial detent index behavior                                 |
| `onDetentChange`     | `((index: number) => void)`                              | `undefined`                          | Callback invoked on detent change                                        |
| `title`              | `ReactNode`                                              | `undefined`                          | Primary heading content displayed in the header region                   |
| `description`        | `ReactNode`                                              | `undefined`                          | Secondary explanatory text paired with the primary label or title        |
| `closeOnBackdrop`    | `boolean`                                                | `undefined`                          | Dismisses the overlay when the backdrop scrim is pressed                 |
| `backdropBlur`       | `boolean`                                                | `config.defaults.sheet.backdropBlur` | Enables or disables backdrop blur on the overlay scrim                   |
| `initialFocusRef`    | `RefObject<unknown>`                                     | `undefined`                          | Reference receiving focus immediately after the overlay opens            |
| `finalFocusRef`      | `RefObject<unknown>`                                     | `undefined`                          | Reference receiving focus restoration after the overlay closes           |
| `portalDisabled`     | `boolean`                                                | `undefined`                          | Renders overlay content inline instead of portaling to the document body |
| `id`                 | `string`                                                 | `undefined`                          | Explicit element identifier used for label association and DOM targeting |
| `testId`             | `string`                                                 | `undefined`                          | Stable `data-testid` selector for automated tests                        |
| `style`              | `PrimitiveStyle`                                         | `undefined`                          | Inline style overrides merged onto the root element                      |
| `children`           | `ReactNode`                                              | `undefined`                          | Nested content rendered inside the component                             |

_Source: `packages/ui/src/components/bottom-sheet/types/bottom_sheet_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `BottomSheetModel` and behavior in `BottomSheetController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.sheet`, `config.interaction.gestures`, `config.layout.safeArea`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Layout:** Stays inside the window. Longer content scrolls below the title. `width`, `minWidth`, `maxWidth`, and margins in `style` size the sheet, every other style shapes its panel.
- **Accessibility and keyboard support:** Automatically exposes `role="dialog"`. Text that scrolls takes the focus, so that the arrow keys reach all of it.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
