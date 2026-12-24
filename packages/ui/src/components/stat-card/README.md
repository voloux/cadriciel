# `StatCard`

`StatCard` renders a compact KPI card displaying a metric label, primary value, semantic delta badge, comparison baseline, and optional inline sparkline. Exported from `@voloux/ui` and `@voloux/ui/collections`.

## Usage

```tsx
import { StatCard } from "@voloux/ui/collections";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <StatCard label="Label" value={42} />
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                | Default     | Description                                                              |
| ---------------- | ------------------- | ----------- | ------------------------------------------------------------------------ |
| `label`          | `string`            | Required    | Visible text label associated with the control                           |
| `value`          | `string \| number`  | Required    | Controlled value of the component                                        |
| `delta`          | `string`            | `undefined` | Configures delta behavior                                                |
| `baseline`       | `string`            | `undefined` | Configures baseline behavior                                             |
| `deltaTone`      | `SemanticTone`      | `undefined` | Configures delta tone behavior                                           |
| `sparklineData`  | `readonly number[]` | `undefined` | Configures sparkline data behavior                                       |
| `sparklineLabel` | `string`            | `undefined` | Configures sparkline label behavior                                      |
| `tilt`           | `boolean`           | `undefined` | Enables subtle perspective tilt tracking pointer movement                |
| `onPress`        | `(() => void)`      | `undefined` | Callback invoked on primary pointer click or keyboard activation         |
| `ariaLabel`      | `string`            | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`             | `string`            | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`         | `string`            | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`          | `PrimitiveStyle`    | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`            | `Ref<unknown>`      | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/stat-card/types/stat_card_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `StatCardModel`, behavior in `StatCardController`, and style resolution in `StatCardStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.card`, `config.defaults.tokens`, `config.icons.lineCap`, `config.interaction.focusRing`, `config.interaction.scrubbing`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="img"`. With `onPress`, one button behind the content announces the label and the value. The sparkline is one Tab stop; arrow keys, `Home`, and `End` move along its points.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
