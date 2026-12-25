# `DropdownMenu`

`DropdownMenu` renders an anchored dropdown menu supporting standard actions, checkbox/radio toggles, nested submenus, and keyboard navigation. Exported from `@voloux/ui` and `@voloux/ui/overlays`.

## Usage

```tsx
import { DropdownMenu } from "@voloux/ui/overlays";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <DropdownMenu trigger={<button type="button">Open</button>} items={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name               | Type                                                     | Default     | Description                                                              |
| ------------------ | -------------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `trigger`          | `ReactNode`                                              | Required    | Anchor element that opens or toggles the floating surface                |
| `items`            | `readonly DropdownMenuItem[]`                            | Required    | Collection of data items rendered by the component                       |
| `open`             | `boolean`                                                | `undefined` | Controlled open visibility state                                         |
| `defaultOpen`      | `boolean`                                                | `undefined` | Initial open state for uncontrolled usage                                |
| `onOpenChange`     | `((open: boolean, details?: OpenChangeDetails) => void)` | `undefined` | Callback invoked when open state changes, with `OpenChangeDetails`       |
| `onSelect`         | `((itemId: string) => void)`                             | `undefined` | Callback invoked when an item or option is selected                      |
| `align`            | `"start" \| "end"`                                       | `undefined` | Cross-axis alignment of child items                                      |
| `outsidePressMode` | `"pass-through" \| "consume"`                            | `undefined` | Configures outside press mode behavior                                   |
| `disabled`         | `boolean`                                                | `undefined` | Keeps the menu closed and disables its trigger                           |
| `portalDisabled`   | `boolean`                                                | `undefined` | Renders overlay content inline instead of portaling to the document body |
| `ariaLabel`        | `string`                                                 | `undefined` | Name of the menu, and of a trigger that is not a control of its own      |
| `id`               | `string`                                                 | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`           | `string`                                                 | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`            | `PrimitiveStyle`                                         | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`              | `Ref<unknown>`                                           | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/dropdown-menu/types/dropdown_menu_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `DropdownMenuModel`, `DropdownMenuPanelModel`, behavior in `DropdownMenuController`, `DropdownMenuPanelController`, and style resolution in `DropdownMenuOriginStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.tokens`, `config.geometry.concentricRadius`, `config.interaction.haptics`, `config.interaction.menuOpenOnPointerDown`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.overlineTransform` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="menu"`, `role="separator"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
