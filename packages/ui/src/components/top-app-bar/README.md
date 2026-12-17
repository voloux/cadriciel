# `TopAppBar`

`TopAppBar` renders a page header bar with optional back navigation, large-title scroll transition, leading/trailing action slots, and `RTL` layout support. Exported from `@voloux/ui` and `@voloux/ui/navigation`.

## Usage

```tsx
import { TopAppBar } from "@voloux/ui/navigation";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <TopAppBar title="Title" />
    </VolouxProvider>
  );
}
```

## Props

| Name                | Type                          | Default                             | Description                                                              |
| ------------------- | ----------------------------- | ----------------------------------- | ------------------------------------------------------------------------ |
| `title`             | `string \| ReactNode`         | Required                            | Primary heading content displayed in the header region                   |
| `subtitle`          | `string \| ReactNode`         | `undefined`                         | Configures subtitle behavior                                             |
| `largeTitle`        | `boolean`                     | `undefined`                         | Configures large title behavior                                          |
| `scrolled`          | `boolean`                     | `undefined`                         | Configures scrolled behavior                                             |
| `onBack`            | `(() => void)`                | `undefined`                         | Callback invoked on back                                                 |
| `backLabel`         | `string`                      | `messages.previous`                 | Configures back label behavior                                           |
| `leading`           | `ReactNode`                   | `undefined`                         | Configures leading behavior                                              |
| `actions`           | `ReactNode`                   | `undefined`                         | Action button descriptors rendered in the bar or sheet                   |
| `actionItems`       | `readonly DropdownMenuItem[]` | `[]`                                | Configures action items behavior                                         |
| `safeArea`          | `boolean`                     | `config.layout.safeArea === "auto"` | Wraps layout edges with safe-area insets when enabled                    |
| `sticky`            | `boolean`                     | `true`                              | Configures sticky behavior                                               |
| `dir`               | `"ltr" \| "rtl"`              | `direction`                         | Explicit text direction override (`ltr` or `rtl`)                        |
| `desktopDragRegion` | `"drag" \| "no-drag"`         | `undefined`                         | Configures desktop drag region behavior                                  |
| `ariaLabel`         | `string`                      | `undefined`                         | Accessible label exposed to assistive technologies                       |
| `id`                | `string`                      | `undefined`                         | Explicit element identifier used for label association and DOM targeting |
| `testId`            | `string`                      | `undefined`                         | Stable `data-testid` selector for automated tests                        |
| `ref`               | `Ref<unknown>`                | `undefined`                         | Forwarded reference to the underlying host element                       |
| `style`             | `PrimitiveStyle`              | `undefined`                         | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/top-app-bar/types/top_app_bar_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TopAppBarModel`, behavior in `TopAppBarController`, and style resolution in `TopAppBarStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.haptics`, `config.layout.safeArea`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.surface.material`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
