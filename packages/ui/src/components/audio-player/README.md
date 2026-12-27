# `AudioPlayer`

`AudioPlayer` renders a waveform audio player supporting compact and expanded layouts, scrubbing, playback rate selection, and controlled transport state. Exported from `@voloux/ui` and `@voloux/ui/media`.

## Usage

```tsx
import { AudioPlayer } from "@voloux/ui/media";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <AudioPlayer src="https://example.com/media.png" title="Title" durationSec={1} />
    </VolouxProvider>
  );
}
```

## Props

| Name                   | Type                           | Default     | Description                                                              |
| ---------------------- | ------------------------------ | ----------- | ------------------------------------------------------------------------ |
| `src`                  | `string`                       | Required    | Source URL for media or avatar imagery                                   |
| `title`                | `string`                       | Required    | Primary heading content displayed in the header region                   |
| `artist`               | `string`                       | `undefined` | Configures artist behavior                                               |
| `durationSec`          | `number`                       | Required    | Configures duration sec behavior                                         |
| `currentTimeSec`       | `number`                       | `undefined` | Time that the app sets; a new `src` without a new time starts at 0       |
| `waveform`             | `readonly number[]`            | `undefined` | Configures waveform behavior                                             |
| `variant`              | `AudioPlayerVariant`           | `undefined` | Visual layout variant for the component                                  |
| `playbackRate`         | `number`                       | `undefined` | Configures playback rate behavior                                        |
| `onPlayChange`         | `((playing: boolean) => void)` | `undefined` | Reports each start and stop, also by a headset, a call, or the end       |
| `onSeek`               | `((seconds: number) => void)`  | `undefined` | Callback invoked on seek                                                 |
| `onPlaybackRateChange` | `((rate: number) => void)`     | `undefined` | Callback invoked on playback rate change                                 |
| `ariaLabel`            | `string`                       | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`                   | `string`                       | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`               | `string`                       | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`                | `PrimitiveStyle`               | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`                  | `Ref<unknown>`                 | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/audio-player/types/audio_player_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `AudioPlayerModel`, behavior in `AudioPlayerController`, and style resolution in `AudioPlayerStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.hover`, `config.interaction.press`, `config.layout.direction`, `config.motion.reducedMotion`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="region"`, `role="slider"`.
- **Playback from outside:** The button follows a file that a headset, the media keys, a phone call, or the browser starts or stops, and `onPlayChange` reports it once. A browser that refuses to play before the first press counts as a stop, and so does a file that cannot be loaded.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
