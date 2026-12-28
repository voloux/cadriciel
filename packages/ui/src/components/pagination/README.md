# `Pagination`

`Pagination` renders a page navigation control with configurable sibling/boundary counts, compact mode, page-size selector, and direct jump input. Exported from `@voloux/ui` and `@voloux/ui/navigation`.

## Usage

```tsx
import { Pagination } from "@voloux/ui/navigation";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Pagination page={1} totalPages={1} />
    </VolouxProvider>
  );
}
```

## Props

| Name               | Type                                                            | Default        | Description                                                              |
| ------------------ | --------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------ |
| `ref`              | `Ref<unknown>`                                                  | `undefined`    | Forwarded reference to the underlying host element                       |
| `page`             | `number`                                                        | Required       | Configures page behavior                                                 |
| `totalPages`       | `number`                                                        | Required       | Configures total pages behavior                                          |
| `onPageChange`     | `((page: number) => void)`                                      | `undefined`    | Callback invoked on page change                                          |
| `tone`             | `SemanticTone`                                                  | `"brand"`      | Semantic color ramp applied to background, border, and foreground tokens |
| `siblingCount`     | `number`                                                        | `1`            | Pages shown on both sides of the current one, where there is room        |
| `boundaryCount`    | `number`                                                        | `1`            | Pages shown at the start and at the end, where there is room             |
| `compact`          | `boolean`                                                       | `false`        | Shows "5 / 10" instead of the page buttons, whatever the room            |
| `showJumpInput`    | `boolean`                                                       | `undefined`    | Controls visibility of the jump input                                    |
| `pageSize`         | `number`                                                        | `undefined`    | Configures page size behavior                                            |
| `pageSizeOptions`  | `readonly number[]`                                             | `[]`           | Configures page size options behavior                                    |
| `onPageSizeChange` | `((pageSize: number) => void)`                                  | `undefined`    | Callback invoked on page size change                                     |
| `ariaCurrent`      | `"page" \| "step" \| "location" \| "date" \| "time" \| boolean` | `"page"`       | Configures aria current behavior                                         |
| `ariaLabel`        | `string`                                                        | `"Pagination"` | Accessible label exposed to assistive technologies                       |
| `disabled`         | `boolean`                                                       | `undefined`    | Disables interaction and applies muted visual styling when `true`        |
| `id`               | `string`                                                        | `undefined`    | Explicit element identifier used for label association and DOM targeting |
| `testId`           | `string`                                                        | `undefined`    | Stable `data-testid` selector for automated tests                        |
| `style`            | `PrimitiveStyle`                                                | `undefined`    | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/pagination/types/pagination_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `PaginationModel`, behavior in `PaginationController`, and style resolution in `PaginationStyleResolver` under unidirectional `MVC` layer rules.
- **Narrow containers:** Shows fewer pages where the ones asked for do not fit, and "5 / 10" where not even five entries do. The arrows keep their place while paging, because the row always has room for the longest page numbers.
- **Configuration integration:** Reads `config.defaults.input`, `config.interaction.haptics`, `config.interaction.hover`, `config.interaction.press`, `config.motion.reducedMotion`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
