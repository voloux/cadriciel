# `CommandPalette`

`CommandPalette` renders a keyboard-first command launcher with fuzzy search, grouped results, recent history, and nested command drill-down. Exported from `@voloux/ui` and `@voloux/ui/navigation`.

## Usage

```tsx
import { CommandPalette } from "@voloux/ui/navigation";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <CommandPalette items={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type                                                                        | Default                                 | Description                                                              |
| ----------------- | --------------------------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------ |
| `ref`             | `Ref<unknown>`                                                              | `undefined`                             | Forwarded reference to the underlying host element                       |
| `open`            | `boolean`                                                                   | `undefined`                             | Controlled open visibility state                                         |
| `defaultOpen`     | `boolean`                                                                   | `undefined`                             | Initial open state for uncontrolled usage                                |
| `onOpenChange`    | `((open: boolean, details?: OpenChangeDetails) => void)`                    | `undefined`                             | Callback invoked when open state changes, with `OpenChangeDetails`       |
| `items`           | `readonly CommandPaletteItem[]`                                             | Required                                | Collection of data items rendered by the component                       |
| `onAsyncSearch`   | `\| ((query: string, signal: AbortSignal) => Promise<readonly CommandPa...` | `undefined`                             | Callback invoked on async search                                         |
| `asyncDebounceMs` | `number`                                                                    | `undefined`                             | Configures async debounce ms behavior                                    |
| `loadingMessage`  | `string`                                                                    | `messages.loadingMore`                  | Configures loading message behavior                                      |
| `errorMessage`    | `string`                                                                    | `asyncError`                            | Configures error message behavior                                        |
| `enableShortcut`  | `boolean`                                                                   | `undefined`                             | Configures enable shortcut behavior                                      |
| `recentIds`       | `readonly string[]`                                                         | `undefined`                             | Configures recent ids behavior                                           |
| `onSelect`        | `((item: CommandPaletteItem) => void)`                                      | `undefined`                             | Callback invoked when an item or option is selected                      |
| `placeholder`     | `string`                                                                    | `"Type a command or search..."`         | Hint text shown while the input value is empty                           |
| `emptyMessage`    | `string`                                                                    | `undefined`                             | Configures empty message behavior                                        |
| `ariaLabel`       | `string`                                                                    | `"Command palette"`                     | Accessible label exposed to assistive technologies                       |
| `portalDisabled`  | `boolean`                                                                   | `undefined`                             | Renders overlay content inline instead of portaling to the document body |
| `id`              | `string`                                                                    | ``voloux-command-palette-${generatedId` | Explicit element identifier used for label association and DOM targeting |
| `testId`          | `string`                                                                    | `undefined`                             | Stable `data-testid` selector for automated tests                        |
| `style`           | `PrimitiveStyle`                                                            | `undefined`                             | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/command-palette/types/command_palette_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `CommandPaletteModel`, behavior in `CommandPaletteController`, and style resolution in `CommandPaletteStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.button`, `config.defaults.sheet`, `config.layout.zIndex`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.overlineTransform` from the active `VolouxProvider` context.
- **Layout:** Stays inside the window and above an open keyboard. `width`, `minWidth`, `maxWidth`, and margins in `style` size the palette, every other style shapes its panel.
- **Groups:** Rows with the same `group` are listed together under one heading, wherever they are in `items`. In the results of a search, the group with the best result comes first.
- **Accessibility and keyboard support:** Automatically exposes `role="alert"`, `role="combobox"`, `role="dialog"`, `role="listbox"`, `role="option"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
