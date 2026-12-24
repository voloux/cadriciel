# `ChartSuite`

`ChartSuite` renders an accessible `SVG` chart suite supporting line, area, bar, pie, donut, scatter, and sparkline visualizations with interactive legends and an inline data table toggle. Exported from `@voloux/ui` and `@voloux/ui/media`.

## Usage

```tsx
import { ChartSuite } from "@voloux/ui/media";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ChartSuite
        type="line"
        series={[
          {
            id: "rev",
            label: "Revenue",
            points: [
              { x: "Jan", y: 120 },
              { x: "Feb", y: 185 },
            ],
          },
        ]}
      />
    </VolouxProvider>
  );
}
```

## Props

| Name                  | Type                                           | Default     | Description                                                              |
| --------------------- | ---------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `type`                | `ChartType`                                    | Required    | Native button or input type attribute                                    |
| `series`              | `readonly ChartSeries[]`                       | Required    | Configures series behavior                                               |
| `width`               | `number`                                       | `undefined` | Configures width behavior                                                |
| `height`              | `number`                                       | `undefined` | Configures height behavior                                               |
| `title`               | `string`                                       | `undefined` | Primary heading content displayed in the header region                   |
| `showLegend`          | `boolean`                                      | `undefined` | Controls visibility of the legend                                        |
| `showDataTableToggle` | `boolean`                                      | `undefined` | Controls visibility of the data table toggle                             |
| `onBrushChange`       | `((range: readonly [number, number]) => void)` | `undefined` | Callback invoked on brush change                                         |
| `ariaLabel`           | `string`                                       | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`                  | `string`                                       | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`              | `string`                                       | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`               | `PrimitiveStyle`                               | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`                 | `Ref<unknown>`                                 | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/chart-suite/types/chart_suite_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ChartSuiteModel`, behavior in `ChartSuiteController`, and style resolution in `ChartSuiteStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.scrubbing`, `config.layout.direction`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.tabularNumerals` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="cell"`, `role="columnheader"`, `role="img"`, `role="row"`, `role="table"`. The data points are one Tab stop; arrow keys, `Home`, and `End` move between them, and `Escape` closes the tooltip.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
