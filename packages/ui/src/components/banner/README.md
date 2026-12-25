# `Banner`

`Banner` renders a full-width system announcement bar with semantic tones, surface emphases, primary action button, and optional dismissal. Exported from `@voloux/ui` and `@voloux/ui/feedback`.

## Usage

```tsx
import { Banner } from "@voloux/ui/feedback";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Banner title="Title" />
    </VolouxProvider>
  );
}
```

## Props

| Name          | Type              | Default     | Description                                                              |
| ------------- | ----------------- | ----------- | ------------------------------------------------------------------------ |
| `title`       | `string`          | Required    | Primary heading content displayed in the header region                   |
| `description` | `string`          | `undefined` | Secondary explanatory text paired with the primary label or title        |
| `tone`        | `SemanticTone`    | `"info"`    | Semantic color ramp applied to background, border, and foreground tokens |
| `emphasis`    | `SurfaceEmphasis` | `"soft"`    | Surface emphasis tier controlling fill, border, and elevation weight     |
| `actionLabel` | `string`          | `undefined` | Configures action label behavior                                         |
| `onAction`    | `(() => void)`    | `undefined` | Callback invoked on action                                               |
| `dismissible` | `boolean`         | `undefined` | Configures dismissible behavior                                          |
| `onDismiss`   | `(() => void)`    | `undefined` | Callback invoked when an item or panel is dismissed                      |
| `icon`        | `ReactNode`       | `undefined` | Icon name or custom node displayed inside the control                    |
| `ariaLabel`   | `string`          | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`          | `string`          | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`      | `string`          | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`       | `PrimitiveStyle`  | `undefined` | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/banner/types/banner_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `BannerModel` and behavior in `BannerController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.press`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Narrow containers:** Where the text would get too narrow beside the action, the action moves below it.
- **Accessibility and keyboard support:** Automatically exposes `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
