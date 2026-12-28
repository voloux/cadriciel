# `Drawer`

`Drawer` renders a slide-over panel anchored to any logical viewport edge (start, end, top, bottom) with `RTL` mirroring and focus management. Exported from `@voloux/ui` and `@voloux/ui/overlays`.

## Usage

```tsx
import { Drawer } from "@voloux/ui/overlays";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Drawer>Content</Drawer>
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type                                                     | Default                              | Description                                                                               |
| ----------------- | -------------------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------- |
| `open`            | `boolean`                                                | `undefined`                          | Controlled open visibility state                                                          |
| `defaultOpen`     | `boolean`                                                | `undefined`                          | Initial open state for uncontrolled usage                                                 |
| `onOpenChange`    | `((open: boolean, details?: OpenChangeDetails) => void)` | `undefined`                          | Callback invoked when open state changes, with `OpenChangeDetails`                        |
| `side`            | `DrawerSide`                                             | `"end"`                              | Configures side behavior                                                                  |
| `size`            | `DrawerSize`                                             | `"md"`                               | Control sizing step scaled by active geometry density                                     |
| `title`           | `ReactNode`                                              | `undefined`                          | Primary heading content displayed in the header region                                    |
| `description`     | `ReactNode`                                              | `undefined`                          | Secondary explanatory text paired with the primary label or title                         |
| `footer`          | `ReactNode`                                              | `undefined`                          | Optional footer slot for secondary actions or metadata                                    |
| `closeOnBackdrop` | `boolean`                                                | `undefined`                          | Dismisses the overlay when the backdrop scrim is pressed                                  |
| `backdropBlur`    | `boolean`                                                | `config.defaults.sheet.backdropBlur` | Enables or disables backdrop blur on the overlay scrim                                    |
| `closeOnEscape`   | `boolean`                                                | `undefined`                          | Dismisses the overlay when the `Escape` key is pressed                                    |
| `showCloseButton` | `boolean`                                                | `undefined`                          | Displays a close action button in the overlay header                                      |
| `swipeToDismiss`  | `boolean`                                                | `true`                               | Closes the drawer when it is swiped toward its edge. A mouse can still select text inside |
| `resizable`       | `boolean`                                                | `undefined`                          | Configures resizable behavior                                                             |
| `minSize`         | `number`                                                 | `220`                                | Configures min size behavior                                                              |
| `maxSize`         | `number`                                                 | `720`                                | Configures max size behavior                                                              |
| `onSizeChange`    | `((size: number) => void)`                               | `undefined`                          | Callback invoked on size change                                                           |
| `initialFocusRef` | `RefObject<unknown>`                                     | `undefined`                          | Reference receiving focus immediately after the overlay opens                             |
| `finalFocusRef`   | `RefObject<unknown>`                                     | `undefined`                          | Reference receiving focus restoration after the overlay closes                            |
| `dir`             | `"ltr" \| "rtl"`                                         | `direction`                          | Explicit text direction override (`ltr` or `rtl`)                                         |
| `portalDisabled`  | `boolean`                                                | `undefined`                          | Renders overlay content inline instead of portaling to the document body                  |
| `id`              | `string`                                                 | `undefined`                          | Explicit element identifier used for label association and DOM targeting                  |
| `testId`          | `string`                                                 | `undefined`                          | Stable `data-testid` selector for automated tests                                         |
| `style`           | `PrimitiveStyle`                                         | `undefined`                          | Inline style overrides merged onto the root element                                       |
| `children`        | `ReactNode`                                              | `undefined`                          | Nested content rendered inside the component                                              |

_Source: `packages/ui/src/components/drawer/types/drawer_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `DrawerModel`, behavior in `DrawerController`, and style resolution in `DrawerLayoutStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.sheet`, `config.interaction.gestures`, `config.interaction.resizing`, `config.layout.safeArea`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Layout:** Paints up to the edges of the window and keeps its parts out of the notch. Longer content scrolls between the title and the footer. Sizes and margins in `style` size the drawer, every other style shapes its panel.
- **Accessibility and keyboard support:** Automatically exposes `role="dialog"`, `role="separator"`. Text that scrolls takes the focus, so that the arrow keys reach all of it.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
