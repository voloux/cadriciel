# `MotionView`

`MotionView` renders a spring-physics motion container for `@voloux/ui`. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { MotionView } from "@voloux/ui/motion";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <MotionView>Content</MotionView>
    </VolouxProvider>
  );
}
```

## Props

| Name            | Type                                                                        | Default     | Description                                                               |
| --------------- | --------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------- |
| `children`      | `ReactNode`                                                                 | `undefined` | Nested content rendered inside the component                              |
| `tier`          | `MotionTier`                                                                | `undefined` | Surface elevation tier controlling depth, translucency, and backdrop blur |
| `spring`        | `SpringConfig`                                                              | `undefined` | Configures spring behavior                                                |
| `durationScale` | `number`                                                                    | `undefined` | Configures duration scale behavior                                        |
| `reducedMotion` | `"system" \| "fade" \| "instant"`                                           | `undefined` | Configures reduced motion behavior                                        |
| `scale`         | `number`                                                                    | `undefined` | Configures scale behavior                                                 |
| `scaleX`        | `number`                                                                    | `undefined` | Configures scale x behavior                                               |
| `scaleY`        | `number`                                                                    | `undefined` | Configures scale y behavior                                               |
| `rotate`        | `number`                                                                    | `undefined` | Configures rotate behavior                                                |
| `delayMs`       | `number`                                                                    | `undefined` | Configures delay ms behavior                                              |
| `opacity`       | `number`                                                                    | `undefined` | Configures opacity behavior                                               |
| `translateX`    | `number`                                                                    | `undefined` | Configures translate x behavior                                           |
| `translateY`    | `number`                                                                    | `undefined` | Configures translate y behavior                                           |
| `initial`       | `\| { readonly opacity?: number; readonly scale?: number; readonly tran...` | `undefined` | Configures initial behavior                                               |
| `className`     | `string`                                                                    | `undefined` | Optional CSS class name forwarded on web renderers                        |
| `testID`        | `string`                                                                    | `undefined` | Stable `data-testid` selector for automated tests                         |
| `style`         | `CSSProperties \| Readonly<Record<string, unknown>>`                        | `undefined` | Inline style overrides merged onto the root element                       |

_Source: `packages/ui/src/motion/components/motion-view/types/motion_view_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `MotionViewModel`, behavior in `MotionViewController`, and output serialization in `MotionView` under unidirectional `MVC` layer rules.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
