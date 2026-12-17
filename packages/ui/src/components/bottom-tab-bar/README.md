# `BottomTabBar`

`BottomTabBar` renders a mobile primary destination bar supporting active icons, numeric badges, floating pill mode, and reselect callbacks. Exported from `@voloux/ui` and `@voloux/ui/navigation`.

## Usage

```tsx
import { BottomTabBar } from "@voloux/ui/navigation";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <BottomTabBar items={[]} activeId="example" onSelect={() => {}} />
    </VolouxProvider>
  );
}
```

## Props

| Name          | Type                       | Default                             | Description                                                              |
| ------------- | -------------------------- | ----------------------------------- | ------------------------------------------------------------------------ |
| `items`       | `readonly BottomTabItem[]` | Required                            | Collection of data items rendered by the component                       |
| `activeId`    | `string`                   | Required                            | Configures active id behavior                                            |
| `onSelect`    | `(id: string) => void`     | Required                            | Callback invoked when an item or option is selected                      |
| `onReselect`  | `((id: string) => void)`   | `undefined`                         | Callback invoked on reselect                                             |
| `onLongPress` | `((id: string) => void)`   | `undefined`                         | Callback invoked on long press                                           |
| `floating`    | `boolean`                  | `undefined`                         | Configures floating behavior                                             |
| `safeArea`    | `boolean`                  | `config.layout.safeArea === "auto"` | Wraps layout edges with safe-area insets when enabled                    |
| `showLabels`  | `boolean`                  | `true`                              | Controls visibility of the labels                                        |
| `tone`        | `SemanticTone`             | `"brand"`                           | Semantic color ramp applied to background, border, and foreground tokens |
| `ariaLabel`   | `string`                   | `"Primary navigation"`              | Accessible label exposed to assistive technologies                       |
| `id`          | `string`                   | `undefined`                         | Explicit element identifier used for label association and DOM targeting |
| `testId`      | `string`                   | `undefined`                         | Stable `data-testid` selector for automated tests                        |
| `ref`         | `Ref<unknown>`             | `undefined`                         | Forwarded reference to the underlying host element                       |
| `style`       | `PrimitiveStyle`           | `undefined`                         | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/bottom-tab-bar/types/bottom_tab_bar_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `BottomTabBarModel`, behavior in `BottomTabBarController`, and style resolution in `BottomTabBarStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.gestures`, `config.layout.direction`, `config.layout.safeArea`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="tab"`, `role="tablist"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
