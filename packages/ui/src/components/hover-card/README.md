# `HoverCard`

`HoverCard` renders a rich non-modal preview card revealed on pointer hover or focus with configurable open/close grace delays. Exported from `@voloux/ui` and `@voloux/ui/overlays`.

## Usage

```tsx
import { HoverCard } from "@voloux/ui/overlays";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <HoverCard trigger={<button type="button">Open</button>} content="Details" />
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                                                     | Default     | Description                                                              |
| ---------------- | -------------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `trigger`        | `ReactNode`                                              | Required    | Element that shows the card while it is hovered or has the focus         |
| `content`        | `ReactNode`                                              | Required    | Floating or panel body content                                           |
| `open`           | `boolean`                                                | `undefined` | Controlled open visibility state                                         |
| `defaultOpen`    | `boolean`                                                | `undefined` | Initial open state for uncontrolled usage                                |
| `onOpenChange`   | `((open: boolean, details?: OpenChangeDetails) => void)` | `undefined` | Callback invoked when open state changes, with `OpenChangeDetails`       |
| `openDelayMs`    | `number`                                                 | `undefined` | Configures open delay ms behavior                                        |
| `closeDelayMs`   | `number`                                                 | `undefined` | Configures close delay ms behavior                                       |
| `placement`      | `"top" \| "bottom" \| "left" \| "right"`                 | `undefined` | Preferred floating placement relative to the anchor element              |
| `disabled`       | `boolean`                                                | `undefined` | Disables interaction and applies muted visual styling when `true`        |
| `portalDisabled` | `boolean`                                                | `undefined` | Renders overlay content inline instead of portaling to the document body |
| `ariaLabel`      | `string`                                                 | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`             | `string`                                                 | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`         | `string`                                                 | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`          | `PrimitiveStyle`                                         | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`            | `Ref<unknown>`                                           | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/hover-card/types/hover_card_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `HoverCardModel`, behavior in `HoverCardController`, and style resolution in `HoverCardOriginStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.tokens`, `config.layout.zIndex`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Menus and other panels:** Closes when its trigger opens a menu or another panel, and stays away while the pointer is in it.
- **Accessibility and keyboard support:** Automatically exposes `role="region"`. A trigger without a control of its own takes the focus, so that the card opens by keyboard as well. Escape closes the card before anything around it, such as a dialog, and after a menu that is open in it.
- **Touch screens:** Opens while a finger rests on the trigger, in browsers and on React Native. Content that has to be pressed belongs in a `Popover`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
