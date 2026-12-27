# `ContextMenu`

`ContextMenu` renders a pointer-triggered right-click or long-press contextual menu with section headers, keyboard shortcuts, and destructive items. Exported from `@voloux/ui` and `@voloux/ui/overlays`.

## Usage

```tsx
import { ContextMenu } from "@voloux/ui/overlays";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ContextMenu trigger={<button type="button">Open</button>} items={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name               | Type                                                     | Default     | Description                                                              |
| ------------------ | -------------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `trigger`          | `ReactNode`                                              | Required    | Anchor element that opens or toggles the floating surface                |
| `items`            | `readonly ContextMenuItem[]`                             | Required    | Collection of data items rendered by the component                       |
| `open`             | `boolean`                                                | `undefined` | Controlled open visibility state                                         |
| `defaultOpen`      | `boolean`                                                | `undefined` | Initial open state for uncontrolled usage                                |
| `onOpenChange`     | `((open: boolean, details?: OpenChangeDetails) => void)` | `undefined` | Callback invoked when open state changes, with `OpenChangeDetails`       |
| `onSelect`         | `((itemId: string) => void)`                             | `undefined` | Callback invoked when an item or option is selected                      |
| `disabled`         | `boolean`                                                | `undefined` | Disables interaction and applies muted visual styling when `true`        |
| `useNativeMenu`    | `boolean`                                                | `undefined` | Configures use native menu behavior                                      |
| `outsidePressMode` | `"pass-through" \| "consume"`                            | `undefined` | Configures outside press mode behavior                                   |
| `portalDisabled`   | `boolean`                                                | `undefined` | Renders overlay content inline instead of portaling to the document body |
| `ariaLabel`        | `string`                                                 | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`               | `string`                                                 | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`           | `string`                                                 | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`            | `PrimitiveStyle`                                         | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`              | `Ref<unknown>`                                           | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/context-menu/types/context_menu_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ContextMenuModel`, behavior in `ContextMenuController`, and style resolution in `ContextMenuOriginStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.tokens`, `config.geometry.concentricRadius`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.overlineTransform`, `config.typography.roles` from the active `VolouxProvider` context.
- **Touch:** A long press opens the menu. The finger can slide to an item then, which is chosen where the finger is lifted. Lifted anywhere else, the menu stays open for a tap.
- **Accessibility and keyboard support:** Automatically exposes `role="menu"`, `role="menuitem"`, `role="separator"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
