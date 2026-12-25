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
        formatValue={(value) => `$${value}K`}
        series={[
          {
            id: "rev",
            label: "Revenue",
            data: [
              { label: "Jan", value: 120 },
              { label: "Feb", value: 185 },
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
| `type`                | `ChartType`                                    | Required    | Kind of chart that shows the data                                        |
| `series`              | `readonly ChartSeries[]`                       | Required    | Data sets with a label and a value per point                             |
| `width`               | `number`                                       | `undefined` | Largest width of the drawing, which otherwise fills its container        |
| `height`              | `number`                                       | `undefined` | Height of the drawing in pixels                                          |
| `title`               | `string`                                       | `undefined` | Primary heading content displayed in the header region                   |
| `formatValue`         | `((value: number) => string)`                  | `undefined` | Text for values on the axis, in the tooltip, and in the data table       |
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
- **Configuration integration:** Reads `config.interaction.scrubbing`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.tabularNumerals` from the active `VolouxProvider` context.
- **Labels:** Writes numbers in the language of the app unless `formatValue` is passed. Every label of the horizontal axis stands under its mark. Labels without room wrap, get shorter, or are left out.
- **Accessibility and keyboard support:** Automatically exposes `role="cell"`, `role="columnheader"`, `role="img"`, `role="row"`, `role="table"`. The data points are one Tab stop; arrow keys, `Home`, and `End` move between them, and `Escape` closes the tooltip.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
