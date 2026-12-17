# `VisuallyHidden`

`VisuallyHidden` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { VisuallyHidden } from "@voloux/ui/primitives";

export function Example() {
  return <VisuallyHidden>Content</VisuallyHidden>;
}
```

## Props

| Name       | Type              | Default     | Description                                                              |
| ---------- | ----------------- | ----------- | ------------------------------------------------------------------------ |
| `as`       | `"span" \| "div"` | `"span"`    | Semantic host element tag rendered on web platforms                      |
| `id`       | `string`          | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`   | `string`          | `undefined` | Stable `data-testid` selector for automated tests                        |
| `children` | `ReactNode`       | `undefined` | Nested content rendered inside the component                             |

_Source: `packages/ui/src/primitives/components/visually-hidden/types/visually_hidden_props.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
