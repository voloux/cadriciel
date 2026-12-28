# `AudioPrimitive`

`AudioPrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { AudioPrimitive } from "@voloux/ui/primitives";

export function Example() {
  return <AudioPrimitive />;
}
```

## Props

| Name               | Type                              | Default     | Description                                         |
| ------------------ | --------------------------------- | ----------- | --------------------------------------------------- |
| `src`              | `string`                          | `undefined` | Source URL for media or avatar imagery              |
| `playing`          | `boolean`                         | `undefined` | Configures playing behavior                         |
| `muted`            | `boolean`                         | `undefined` | Configures muted behavior                           |
| `volume`           | `number`                          | `undefined` | Configures volume behavior                          |
| `playbackRate`     | `number`                          | `undefined` | Configures playback rate behavior                   |
| `currentTime`      | `number`                          | `undefined` | Configures current time behavior                    |
| `loop`             | `boolean`                         | `undefined` | Configures loop behavior                            |
| `preload`          | `"none" \| "metadata" \| "auto"`  | `undefined` | Configures preload behavior                         |
| `ariaLabel`        | `string`                          | `undefined` | Accessible label exposed to assistive technologies  |
| `testId`           | `string`                          | `undefined` | Stable `data-testid` selector for automated tests   |
| `style`            | `PrimitiveStyle`                  | `undefined` | Inline style overrides merged onto the root element |
| `onTimeUpdate`     | `((currentTime: number) => void)` | `undefined` | Callback invoked on time update                     |
| `onEnded`          | `(() => void)`                    | `undefined` | Callback invoked on ended                           |
| `onPlayChange`     | `((playing: boolean) => void)`    | `undefined` | Reports starts and stops other than by `playing`    |
| `onDurationChange` | `((duration: number) => void)`    | `undefined` | Callback invoked on duration change                 |

_Source: `packages/ui/src/primitives/components/audio-primitive/types/audio_primitive_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `AudioPrimitiveModel` and behavior in `AudioPrimitiveController` under unidirectional `MVC` layer rules.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
