# `TableOfContents`

`TableOfContents` renders a document outline navigation with active heading tracking, nested heading indentation, and compact collapsible disclosure mode. Exported from `@voloux/ui` and `@voloux/ui/navigation`.

## Usage

```tsx
import { TableOfContents } from "@voloux/ui/navigation";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <TableOfContents items={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type                                                | Default          | Description                                                              |
| ----------------- | --------------------------------------------------- | ---------------- | ------------------------------------------------------------------------ |
| `ref`             | `Ref<unknown>`                                      | `undefined`      | Forwarded reference to the underlying host element                       |
| `items`           | `readonly TableOfContentsItem[]`                    | Required         | Collection of data items rendered by the component                       |
| `activeId`        | `string`                                            | `undefined`      | Configures active id behavior                                            |
| `onSelect`        | `((id: string, item: TableOfContentsItem) => void)` | `undefined`      | Callback invoked when an item or option is selected                      |
| `title`           | `string`                                            | `"On this page"` | Primary heading content displayed in the header region                   |
| `compact`         | `boolean`                                           | `undefined`      | Configures compact behavior                                              |
| `defaultExpanded` | `boolean`                                           | `undefined`      | Initial uncontrolled expanded                                            |
| `ariaLabel`       | `string`                                            | `titleText`      | Accessible label exposed to assistive technologies                       |
| `id`              | `string`                                            | `undefined`      | Explicit element identifier used for label association and DOM targeting |
| `testId`          | `string`                                            | `undefined`      | Stable `data-testid` selector for automated tests                        |
| `style`           | `PrimitiveStyle`                                    | `undefined`      | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/table-of-contents/types/table_of_contents_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TableOfContentsModel`, behavior in `TableOfContentsController`, and style resolution in `TableOfContentsStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.haptics`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.overlineTransform`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
