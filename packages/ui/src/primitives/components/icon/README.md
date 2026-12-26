# `Icon`

`Icon` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { Icon } from "@voloux/ui/primitives";

export function Example() {
  return <Icon name="check-circle" />;
}
```

## Props

| Name          | Type                                     | Default     | Description                                                              |
| ------------- | ---------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `name`        | `BootstrapIconName`                      | Required    | Form field or icon identifier name                                       |
| `size`        | `IconSize`                               | `undefined` | Named sizes follow the text, numbers are pixels                          |
| `color`       | `string`                                 | `undefined` | Configures color behavior                                                |
| `tone`        | `SemanticTone`                           | `undefined` | Semantic color ramp applied to background, border, and foreground tokens |
| `rotate`      | `0 \| 90 \| 180 \| 270 \| (number & {})` | `undefined` | Configures rotate behavior                                               |
| `flip`        | `"horizontal" \| "vertical" \| "both"`   | `undefined` | Configures flip behavior                                                 |
| `mirrorInRtl` | `boolean`                                | `undefined` | Configures mirror in rtl behavior                                        |
| `spin`        | `boolean`                                | `undefined` | Configures spin behavior                                                 |
| `ariaLabel`   | `string`                                 | `undefined` | Accessible label exposed to assistive technologies                       |
| `style`       | `PrimitiveStyle`                         | `undefined` | Inline style overrides merged onto the root element                      |
| `testId`      | `string`                                 | `undefined` | Stable `data-testid` selector for automated tests                        |

_Source: `packages/ui/src/primitives/components/icon/types/icon_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `IconModel` and behavior in `IconController`, `IconRegistryController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.icons.autoMirrorDirectionalIcons`, `config.icons.defaultSize`, `config.motion.profile`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
- **Unknown names:** A name that is not in the icon set, for example from stored data, draws an empty picture of the same size.
- **Custom icon sets:** An adapter from `IconAdapterContext` receives `name`, `size`, `color`, `strokeWidth`, `lineCap`, `ariaLabel`, and `testId`, and only draws the icon. `Icon` applies `rotate`, `flip`, `spin`, `mirrorInRtl`, and `style` around it, on every platform.
