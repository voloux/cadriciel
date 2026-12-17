# `Alert`

`Alert` renders an inline contextual status callout supporting semantic tones, surface emphases, expandable diagnostic details, and action slots. Exported from `@voloux/ui` and `@voloux/ui/feedback`.

## Usage

```tsx
import { Alert } from "@voloux/ui/feedback";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Alert title="Title" />
    </VolouxProvider>
  );
}
```

## Props

| Name                 | Type                  | Default     | Description                                                              |
| -------------------- | --------------------- | ----------- | ------------------------------------------------------------------------ |
| `title`              | `string`              | Required    | Primary heading content displayed in the header region                   |
| `description`        | `string`              | `undefined` | Secondary explanatory text paired with the primary label or title        |
| `details`            | `ReactNode`           | `undefined` | Configures details behavior                                              |
| `detailsLabel`       | `string`              | Derived     | Configures details label behavior                                        |
| `defaultDetailsOpen` | `boolean`             | `undefined` | Initial uncontrolled details open                                        |
| `tone`               | `SemanticTone`        | `"info"`    | Semantic color ramp applied to background, border, and foreground tokens |
| `emphasis`           | `SurfaceEmphasis`     | `"soft"`    | Surface emphasis tier controlling fill, border, and elevation weight     |
| `action`             | `ReactNode`           | `undefined` | Configures action behavior                                               |
| `dismissible`        | `boolean`             | `undefined` | Configures dismissible behavior                                          |
| `onDismiss`          | `(() => void)`        | `undefined` | Callback invoked when an item or panel is dismissed                      |
| `icon`               | `ReactNode`           | `undefined` | Icon name or custom node displayed inside the control                    |
| `role`               | `"alert" \| "status"` | `undefined` | Explicit `ARIA` role override for the root element                       |
| `ariaLabel`          | `string`              | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`                 | `string`              | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`             | `string`              | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`              | `PrimitiveStyle`      | `undefined` | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/alert/types/alert_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `AlertModel` and behavior in `AlertController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
