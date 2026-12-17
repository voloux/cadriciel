# `EmptyState`

`EmptyState` renders a structured zero-data and error fallback container with optional illustration, semantic tone, and primary/secondary actions. Exported from `@voloux/ui` and `@voloux/ui/feedback`.

## Usage

```tsx
import { EmptyState } from "@voloux/ui/feedback";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <EmptyState title="Title" />
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type             | Default     | Description                                                              |
| ----------------- | ---------------- | ----------- | ------------------------------------------------------------------------ |
| `icon`            | `ReactNode`      | `undefined` | Icon name or custom node displayed inside the control                    |
| `title`           | `string`         | Required    | Primary heading content displayed in the header region                   |
| `description`     | `string`         | `undefined` | Secondary explanatory text paired with the primary label or title        |
| `primaryAction`   | `ReactNode`      | `undefined` | Configures primary action behavior                                       |
| `secondaryAction` | `ReactNode`      | `undefined` | Configures secondary action behavior                                     |
| `compact`         | `boolean`        | `undefined` | Configures compact behavior                                              |
| `tone`            | `SemanticTone`   | `"neutral"` | Semantic color ramp applied to background, border, and foreground tokens |
| `ariaLabel`       | `string`         | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`              | `string`         | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`          | `string`         | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`           | `PrimitiveStyle` | `undefined` | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/empty-state/types/empty_state_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `EmptyStateModel` and behavior in `EmptyStateController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="region"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
