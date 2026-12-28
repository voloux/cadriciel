# `Link`

`Link` renders an accessible navigational hyperlink primitive with semantic tone ramps, configurable underline behavior, external-link affordances, and current-page indication. Exported from `@voloux/ui` and `@voloux/ui/actions`.

## Usage

```tsx
import { Link } from "@voloux/ui/actions";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Link>Content</Link>
    </VolouxProvider>
  );
}
```

## Props

| Name          | Type                                                            | Default                                      | Description                                                               |
| ------------- | --------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------- |
| `href`        | `string`                                                        | `undefined`                                  | Destination URL for anchor navigation                                     |
| `external`    | `boolean`                                                       | `undefined`                                  | Opens the destination in a new tab and shows an arrow icon after the text |
| `underline`   | `LinkUnderline`                                                 | `config.defaults.link.underline` (`"hover"`) | When the text is underlined: always, while hovered or focused, or never   |
| `tone`        | `SemanticTone`                                                  | `config.defaults.link.tone` (`"brand"`)      | Semantic color ramp of the text, the underline, and the icon              |
| `disabled`    | `boolean`                                                       | `undefined`                                  | Disables interaction and applies muted visual styling when `true`         |
| `onPress`     | `(() => void)`                                                  | `undefined`                                  | Callback invoked on primary pointer click or keyboard activation          |
| `ariaLabel`   | `string`                                                        | `undefined`                                  | Accessible label exposed to assistive technologies                        |
| `ariaCurrent` | `boolean \| "page" \| "step" \| "location" \| "date" \| "time"` | `undefined`                                  | Configures aria current behavior                                          |
| `id`          | `string`                                                        | `undefined`                                  | Explicit element identifier used for label association and DOM targeting  |
| `testId`      | `string`                                                        | `undefined`                                  | Stable `data-testid` selector for automated tests                         |
| `style`       | `PrimitiveStyle`                                                | `undefined`                                  | Inline style overrides merged onto the root element                       |
| `ref`         | `Ref<unknown>`                                                  | `undefined`                                  | Forwarded reference to the underlying host element                        |
| `children`    | `ReactNode`                                                     | `undefined`                                  | Nested content rendered inside the component                              |

_Source: `packages/ui/src/components/link/types/link_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `LinkModel` and behavior in `LinkController` under unidirectional `MVC` layer rules.
- **Inherits its text style:** A link takes the font and size of the text around it, so it can stand in the middle of a sentence.
- **Behaves like text:** A link breaks across lines with the text around it, can be selected and copied with it, and keeps the icon of an external destination on the line of its last word.
- **Configuration integration:** Reads `config.defaults.link`, `config.interaction.disabledOpacity`, `config.interaction.focusRing`, `config.layout.direction`, and `config.typography.weights` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
