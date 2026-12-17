# `Breadcrumbs`

`Breadcrumbs` renders a hierarchical path trail with automatic middle-segment collapsing, custom separators, and `RTL` support. Exported from `@voloux/ui` and `@voloux/ui/navigation`.

## Usage

```tsx
import { Breadcrumbs } from "@voloux/ui/navigation";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Breadcrumbs items={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name                  | Type                        | Default                | Description                                                              |
| --------------------- | --------------------------- | ---------------------- | ------------------------------------------------------------------------ |
| `items`               | `readonly BreadcrumbItem[]` | Required               | Collection of data items rendered by the component                       |
| `maxItems`            | `number`                    | Derived                | Configures max items behavior                                            |
| `itemsBeforeCollapse` | `number`                    | `undefined`            | Configures items before collapse behavior                                |
| `itemsAfterCollapse`  | `number`                    | `undefined`            | Configures items after collapse behavior                                 |
| `separator`           | `ReactNode`                 | `(`                    | Configures separator behavior                                            |
| `dir`                 | `"ltr" \| "rtl"`            | `direction`            | Explicit text direction override (`ltr` or `rtl`)                        |
| `ariaLabel`           | `string`                    | `"Breadcrumb"`         | Accessible label exposed to assistive technologies                       |
| `collapseLabel`       | `string`                    | `messages.moreActions` | Configures collapse label behavior                                       |
| `id`                  | `string`                    | `undefined`            | Explicit element identifier used for label association and DOM targeting |
| `testId`              | `string`                    | `undefined`            | Stable `data-testid` selector for automated tests                        |
| `ref`                 | `Ref<unknown>`              | `undefined`            | Forwarded reference to the underlying host element                       |
| `style`               | `PrimitiveStyle`            | `undefined`            | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/breadcrumbs/types/breadcrumbs_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `BreadcrumbsModel`, behavior in `BreadcrumbsController`, and style resolution in `BreadcrumbsStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.geometry.concentricRadius`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="menu"`, `role="menuitem"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
