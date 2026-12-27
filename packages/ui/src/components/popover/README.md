# `Popover`

`Popover` renders an anchored floating container with 12-position placement, optional directional arrow, and Escape/outside-press dismissal. Exported from `@voloux/ui` and `@voloux/ui/overlays`.

## Usage

```tsx
import { Popover } from "@voloux/ui/overlays";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Popover trigger={<button type="button">Open</button>}>Content</Popover>
    </VolouxProvider>
  );
}
```

## Props

| Name                  | Type                                                     | Default     | Description                                                              |
| --------------------- | -------------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `open`                | `boolean`                                                | `undefined` | Controlled open visibility state                                         |
| `defaultOpen`         | `boolean`                                                | `undefined` | Initial open state for uncontrolled usage                                |
| `onOpenChange`        | `((open: boolean, details?: OpenChangeDetails) => void)` | `undefined` | Callback invoked when open state changes, with `OpenChangeDetails`       |
| `trigger`             | `ReactNode`                                              | Required    | Button that opens the panel, or content that gets a button around it     |
| `placement`           | `FloatingPlacement`                                      | `"bottom"`  | Preferred floating placement relative to the anchor element              |
| `offset`              | `number`                                                 | Derived     | Pixel distance between the anchor and floating surface                   |
| `showArrow`           | `boolean`                                                | `undefined` | Renders a directional pointer arrow anchored to the trigger              |
| `closeOnEscape`       | `boolean`                                                | `undefined` | Dismisses the overlay when the `Escape` key is pressed                   |
| `closeOnOutsidePress` | `boolean`                                                | `undefined` | Dismisses the overlay on a press outside, or when Tab leaves the panel   |
| `outsidePressMode`    | `"pass-through" \| "consume"`                            | `undefined` | Configures outside press mode behavior                                   |
| `portalDisabled`      | `boolean`                                                | `false`     | Renders overlay content inline instead of portaling to the document body |
| `ariaLabel`           | `string`                                                 | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`                  | `string`                                                 | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`              | `string`                                                 | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`               | `PrimitiveStyle`                                         | `undefined` | Inline style overrides merged onto the root element                      |
| `children`            | `ReactNode`                                              | `undefined` | Nested content rendered inside the component                             |

_Source: `packages/ui/src/components/popover/types/popover_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `PopoverModel`, behavior in `PopoverController`, and style resolution in `PopoverArrowStyleResolver`, `PopoverOriginStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.tokens`, `config.layout.zIndex`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Triggers:** A control takes the press itself. Any other content gets a button around it. A component of your own passes `onPress` on to its control, or `onClick` to a `<button>`.
- **Accessibility and keyboard support:** Automatically exposes `role="dialog"`. The panel keeps the place of its trigger in the tab order, and focus returns to the trigger when it closes. Escape closes it wherever the focus is, but first what lies above it, such as a dialog or a menu that is open in it.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
