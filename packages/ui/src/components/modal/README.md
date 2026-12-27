# `Modal`

`Modal` renders a centered dialog overlay with focus trapping, size presets, nested depth scaling, and Liquid Glass refraction. Exported from `@voloux/ui` and `@voloux/ui/overlays`.

## Usage

```tsx
import { Modal } from "@voloux/ui/overlays";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Modal>Content</Modal>
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type                                                     | Default                              | Description                                                              |
| ----------------- | -------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------ |
| `open`            | `boolean`                                                | `undefined`                          | Controlled open visibility state                                         |
| `defaultOpen`     | `boolean`                                                | `undefined`                          | Initial open state for uncontrolled usage                                |
| `onOpenChange`    | `((open: boolean, details?: OpenChangeDetails) => void)` | `undefined`                          | Callback invoked when open state changes, with `OpenChangeDetails`       |
| `title`           | `ReactNode`                                              | `undefined`                          | Primary heading content displayed in the header region                   |
| `description`     | `ReactNode`                                              | `undefined`                          | Secondary explanatory text paired with the primary label or title        |
| `footer`          | `ReactNode`                                              | `undefined`                          | Optional footer slot for secondary actions or metadata                   |
| `size`            | `ModalSize`                                              | `"md"`                               | Control sizing step scaled by active geometry density                    |
| `nestingDepth`    | `number`                                                 | `0`                                  | Configures nesting depth behavior                                        |
| `closeOnBackdrop` | `boolean`                                                | `undefined`                          | Dismisses the overlay when the backdrop scrim is pressed                 |
| `backdropBlur`    | `boolean`                                                | `config.defaults.sheet.backdropBlur` | Enables or disables backdrop blur on the overlay scrim                   |
| `closeOnEscape`   | `boolean`                                                | `undefined`                          | Dismisses the overlay when the `Escape` key is pressed                   |
| `showCloseButton` | `boolean`                                                | `undefined`                          | Displays a close action button in the overlay header                     |
| `resizable`       | `boolean`                                                | `undefined`                          | Configures resizable behavior                                            |
| `minWidth`        | `number`                                                 | `320`                                | Configures min width behavior                                            |
| `maxWidth`        | `number`                                                 | `1200`                               | Configures max width behavior                                            |
| `onSizeChange`    | `((width: number) => void)`                              | `undefined`                          | Callback invoked on size change                                          |
| `draggable`       | `boolean`                                                | `undefined`                          | Configures draggable behavior                                            |
| `swipeToDismiss`  | `boolean`                                                | `undefined`                          | Configures swipe to dismiss behavior                                     |
| `initialFocusRef` | `RefObject<unknown>`                                     | `undefined`                          | Reference receiving focus immediately after the overlay opens            |
| `finalFocusRef`   | `RefObject<unknown>`                                     | `undefined`                          | Reference receiving focus restoration after the overlay closes           |
| `portalDisabled`  | `boolean`                                                | `undefined`                          | Renders overlay content inline instead of portaling to the document body |
| `ariaLabel`       | `string`                                                 | `undefined`                          | Accessible label exposed to assistive technologies                       |
| `id`              | `string`                                                 | `undefined`                          | Explicit element identifier used for label association and DOM targeting |
| `testId`          | `string`                                                 | `undefined`                          | Stable `data-testid` selector for automated tests                        |
| `style`           | `PrimitiveStyle`                                         | `undefined`                          | Inline style overrides merged onto the root element                      |
| `children`        | `ReactNode`                                              | `undefined`                          | Nested content rendered inside the component                             |

_Source: `packages/ui/src/components/modal/types/modal_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ModalModel`, behavior in `ModalController`, and style resolution in `ModalMaxWidthStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.sheet`, `config.defaults.tokens`, `config.interaction.gestures`, `config.interaction.resizing`, `config.layout.safeArea`, `config.layout.zIndex`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Layout:** Stays inside the window and out of its notch. Longer content scrolls between the title and the footer. `width`, `minWidth`, `maxWidth`, and margins in `style` size the dialog, every other style shapes its panel.
- **Accessibility and keyboard support:** Automatically exposes `role="dialog"`, `role="separator"`. Text that scrolls takes the focus, so that the arrow keys reach all of it.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
