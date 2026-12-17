# `VideoPlayer`

`VideoPlayer` renders an accessible video player with poster frames, timeline scrubbing, mute and closed-caption toggles, and playback speed controls. Exported from `@voloux/ui` and `@voloux/ui/media`.

## Usage

```tsx
import { VideoPlayer } from "@voloux/ui/media";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <VideoPlayer src="https://example.com/media.png" />
    </VolouxProvider>
  );
}
```

## Props

| Name                   | Type                                 | Default     | Description                                                              |
| ---------------------- | ------------------------------------ | ----------- | ------------------------------------------------------------------------ |
| `src`                  | `string`                             | Required    | Source URL for media or avatar imagery                                   |
| `poster`               | `string`                             | `undefined` | Configures poster behavior                                               |
| `title`                | `string`                             | `undefined` | Primary heading content displayed in the header region                   |
| `durationSec`          | `number`                             | `undefined` | Configures duration sec behavior                                         |
| `initialTimeSec`       | `number`                             | `undefined` | Configures initial time sec behavior                                     |
| `captionsEnabled`      | `boolean`                            | `undefined` | Configures captions enabled behavior                                     |
| `captionText`          | `string`                             | `undefined` | Configures caption text behavior                                         |
| `captionsSrc`          | `string`                             | `undefined` | Configures captions src behavior                                         |
| `captionsLabel`        | `string`                             | `undefined` | Configures captions label behavior                                       |
| `captionsLang`         | `string`                             | `undefined` | Configures captions lang behavior                                        |
| `playbackRate`         | `number`                             | `undefined` | Configures playback rate behavior                                        |
| `muted`                | `boolean`                            | `undefined` | Configures muted behavior                                                |
| `onPlayChange`         | `((playing: boolean) => void)`       | `undefined` | Callback invoked on play change                                          |
| `onTimeChange`         | `((currentTimeSec: number) => void)` | `undefined` | Callback invoked on time change                                          |
| `onMuteChange`         | `((muted: boolean) => void)`         | `undefined` | Callback invoked on mute change                                          |
| `onCaptionsChange`     | `((enabled: boolean) => void)`       | `undefined` | Callback invoked on captions change                                      |
| `onPlaybackRateChange` | `((rate: number) => void)`           | `undefined` | Callback invoked on playback rate change                                 |
| `ariaLabel`            | `string`                             | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`                   | `string`                             | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`               | `string`                             | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`                | `PrimitiveStyle`                     | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`                  | `Ref<unknown>`                       | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/video-player/types/video_player_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `VideoPlayerModel`, behavior in `VideoPlayerController`, and style resolution in `VideoPlayerStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.press`, `config.layout.direction`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="region"`, `role="slider"`, `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
