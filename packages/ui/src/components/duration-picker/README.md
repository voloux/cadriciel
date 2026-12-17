# `DurationPicker`

`DurationPicker` renders a hours, minutes, and optional seconds duration input with quick-select preset chips, min/max clamping, and semantic color tones. Exported from `@voloux/ui` and `@voloux/ui/temporal`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { DurationPicker } from "@voloux/ui/temporal";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <DurationPicker />
    </VolouxProvider>
  );
}
```

## Props

| Name                  | Type                               | Default                  | Description                                                              |
| --------------------- | ---------------------------------- | ------------------------ | ------------------------------------------------------------------------ |
| `totalSeconds`        | `number`                           | `undefined`              | Configures total seconds behavior                                        |
| `defaultTotalSeconds` | `number`                           | `undefined`              | Initial uncontrolled total seconds                                       |
| `minSeconds`          | `number`                           | `0`                      | Configures min seconds behavior                                          |
| `maxSeconds`          | `number`                           | `undefined`              | Configures max seconds behavior                                          |
| `presets`             | `readonly DurationPreset[]`        | `defaultDurationPresets` | Configures presets behavior                                              |
| `showSeconds`         | `boolean`                          | `undefined`              | Controls visibility of the seconds                                       |
| `disabled`            | `boolean`                          | `undefined`              | Disables interaction and applies muted visual styling when `true`        |
| `tone`                | `SemanticTone`                     | `"brand"`                | Semantic color ramp applied to background, border, and foreground tokens |
| `id`                  | `string`                           | Derived                  | Explicit element identifier used for label association and DOM targeting |
| `testId`              | `string`                           | `undefined`              | Stable `data-testid` selector for automated tests                        |
| `style`               | `PrimitiveStyle`                   | `undefined`              | Inline style overrides merged onto the root element                      |
| `onChange`            | `((totalSeconds: number) => void)` | `undefined`              | Callback invoked whenever the active value changes                       |

_Source: `packages/ui/src/components/duration-picker/types/duration_picker_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `DurationPickerModel`, behavior in `DurationPickerController`, and style resolution in `DurationPickerStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.interaction.focusRing`, `config.interaction.press`, `config.interaction.scrubbing`, `config.layout.direction`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`, `role="spinbutton"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
