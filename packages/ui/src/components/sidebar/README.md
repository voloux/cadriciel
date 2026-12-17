# `Sidebar`

`Sidebar` renders a collapsible workspace navigation sidebar supporting grouped sections, nested tree items, badges, and rail collapse. Exported from `@voloux/ui` and `@voloux/ui/navigation`.

## Usage

```tsx
import { Sidebar } from "@voloux/ui/navigation";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Sidebar sections={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name                 | Type                             | Default                                      | Description                                                              |
| -------------------- | -------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------ |
| `sections`           | `readonly SidebarSection[]`      | Required                                     | Configures sections behavior                                             |
| `activeId`           | `string`                         | `undefined`                                  | Configures active id behavior                                            |
| `onSelect`           | `((id: string) => void)`         | `undefined`                                  | Callback invoked when an item or option is selected                      |
| `collapsed`          | `boolean`                        | `undefined`                                  | Configures collapsed behavior                                            |
| `defaultCollapsed`   | `boolean`                        | `undefined`                                  | Initial uncontrolled collapsed                                           |
| `onCollapsedChange`  | `((collapsed: boolean) => void)` | `undefined`                                  | Callback invoked on collapsed change                                     |
| `width`              | `number`                         | `SidebarStyleResolver.defaultSidebarWidth`   | Configures width behavior                                                |
| `collapsedWidth`     | `number`                         | `SidebarStyleResolver.defaultCollapsedWidth` | Configures collapsed width behavior                                      |
| `resizable`          | `boolean`                        | `undefined`                                  | Configures resizable behavior                                            |
| `minWidth`           | `number`                         | `180`                                        | Configures min width behavior                                            |
| `maxWidth`           | `number`                         | `480`                                        | Configures max width behavior                                            |
| `onWidthChange`      | `((width: number) => void)`      | `undefined`                                  | Callback invoked on width change                                         |
| `header`             | `ReactNode`                      | `undefined`                                  | Optional header slot rendered above the main body                        |
| `footer`             | `ReactNode`                      | `undefined`                                  | Optional footer slot for secondary actions or metadata                   |
| `showCollapseToggle` | `boolean`                        | `onCollapsedChange !== undefined`            | Controls visibility of the collapse toggle                               |
| `collapseLabel`      | `string`                         | `"Collapse sidebar"`                         | Configures collapse label behavior                                       |
| `expandLabel`        | `string`                         | `"Expand sidebar"`                           | Configures expand label behavior                                         |
| `desktopDragRegion`  | `"drag" \| "no-drag"`            | `undefined`                                  | Configures desktop drag region behavior                                  |
| `tone`               | `SemanticTone`                   | `"brand"`                                    | Semantic color ramp applied to background, border, and foreground tokens |
| `ariaLabel`          | `string`                         | `"Workspace navigation"`                     | Accessible label exposed to assistive technologies                       |
| `id`                 | `string`                         | `undefined`                                  | Explicit element identifier used for label association and DOM targeting |
| `testId`             | `string`                         | `undefined`                                  | Stable `data-testid` selector for automated tests                        |
| `ref`                | `Ref<unknown>`                   | `undefined`                                  | Forwarded reference to the underlying host element                       |
| `style`              | `PrimitiveStyle`                 | `undefined`                                  | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/sidebar/types/sidebar_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SidebarModel`, behavior in `SidebarController`, and style resolution in `SidebarStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.gestures`, `config.interaction.resizing`, `config.motion.layoutTransitions`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="separator"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
