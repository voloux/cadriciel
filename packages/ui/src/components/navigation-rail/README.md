# `NavigationRail`

`NavigationRail` renders a compact vertical navigation rail that expands into a labeled drawer with optional header and footer slots. Exported from `@voloux/ui` and `@voloux/ui/navigation`.

## Usage

```tsx
import { NavigationRail } from "@voloux/ui/navigation";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <NavigationRail items={[]} activeId="example" onSelect={() => {}} />
    </VolouxProvider>
  );
}
```

## Props

| Name               | Type                            | Default             | Description                                                              |
| ------------------ | ------------------------------- | ------------------- | ------------------------------------------------------------------------ |
| `items`            | `readonly NavigationRailItem[]` | Required            | Collection of data items rendered by the component                       |
| `activeId`         | `string`                        | Required            | Configures active id behavior                                            |
| `onSelect`         | `(id: string) => void`          | Required            | Callback invoked when an item or option is selected                      |
| `expanded`         | `boolean`                       | `undefined`         | Configures expanded behavior                                             |
| `defaultExpanded`  | `boolean`                       | `undefined`         | Initial uncontrolled expanded                                            |
| `onExpandedChange` | `((expanded: boolean) => void)` | `undefined`         | Callback invoked on expanded change                                      |
| `headerSlot`       | `ReactNode`                     | `undefined`         | Configures header slot behavior                                          |
| `footerSlot`       | `ReactNode`                     | `undefined`         | Configures footer slot behavior                                          |
| `tone`             | `SemanticTone`                  | `"brand"`           | Semantic color ramp applied to background, border, and foreground tokens |
| `ariaLabel`        | `string`                        | `"Navigation rail"` | Accessible label exposed to assistive technologies                       |
| `id`               | `string`                        | `undefined`         | Explicit element identifier used for label association and DOM targeting |
| `testId`           | `string`                        | `undefined`         | Stable `data-testid` selector for automated tests                        |
| `ref`              | `Ref<unknown>`                  | `undefined`         | Forwarded reference to the underlying host element                       |
| `style`            | `PrimitiveStyle`                | `undefined`         | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/navigation-rail/types/navigation_rail_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `NavigationRailModel`, behavior in `NavigationRailController`, and style resolution in `NavigationRailStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.press`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
