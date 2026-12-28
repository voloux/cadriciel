# `VideoPrimitive`

`VideoPrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { VideoPrimitive } from "@voloux/ui/primitives";

export function Example() {
  return <VideoPrimitive />;
}
```

## Props

| Name               | Type                              | Default     | Description                                                                                              |
| ------------------ | --------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------- |
| `src`              | `string`                          | `undefined` | Source URL for media or avatar imagery                                                                   |
| `poster`           | `string`                          | `undefined` | Configures poster behavior                                                                               |
| `captionsSrc`      | `string`                          | `undefined` | Configures captions src behavior                                                                         |
| `captionsLabel`    | `string`                          | `undefined` | Configures captions label behavior                                                                       |
| `captionsLang`     | `string`                          | `undefined` | Configures captions lang behavior                                                                        |
| `playing`          | `boolean`                         | `undefined` | Configures playing behavior                                                                              |
| `muted`            | `boolean`                         | `undefined` | Configures muted behavior                                                                                |
| `volume`           | `number`                          | `undefined` | Configures volume behavior                                                                               |
| `playbackRate`     | `number`                          | `undefined` | Configures playback rate behavior                                                                        |
| `currentTime`      | `number`                          | `undefined` | Configures current time behavior                                                                         |
| `captionsEnabled`  | `boolean`                         | `undefined` | Whether the captions are switched on                                                                     |
| `loop`             | `boolean`                         | `undefined` | Configures loop behavior                                                                                 |
| `playsInline`      | `boolean`                         | `undefined` | Configures plays inline behavior                                                                         |
| `ariaLabel`        | `string`                          | `undefined` | Accessible label exposed to assistive technologies                                                       |
| `testId`           | `string`                          | `undefined` | Stable `data-testid` selector for automated tests                                                        |
| `style`            | `PrimitiveStyle`                  | `undefined` | Inline style overrides merged onto the root element                                                      |
| `onTimeUpdate`     | `((currentTime: number) => void)` | `undefined` | Callback invoked on time update                                                                          |
| `onEnded`          | `(() => void)`                    | `undefined` | Callback invoked on ended                                                                                |
| `onPlayChange`     | `((playing: boolean) => void)`    | `undefined` | Reports starts and stops other than by `playing`                                                         |
| `onCaptionChange`  | `((text: string) => void)`        | `undefined` | Receives the captions that are due, or `""` between two of them, and keeps the browser from drawing them |
| `onDurationChange` | `((duration: number) => void)`    | `undefined` | Callback invoked on duration change                                                                      |

_Source: `packages/ui/src/primitives/components/video-primitive/types/video_primitive_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `VideoPrimitiveModel` and behavior in `VideoPrimitiveController` under unidirectional `MVC` layer rules.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
