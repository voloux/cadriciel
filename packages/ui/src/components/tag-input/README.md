# `TagInput`

`TagInput` renders a tokenized tag entry input supporting customizable delimiters, maximum tag limits, duplicate prevention, and keyboard chip removal. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { TagInput } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <TagInput />
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type                                  | Default        | Description                                                              |
| ----------------- | ------------------------------------- | -------------- | ------------------------------------------------------------------------ |
| `tags`            | `readonly string[]`                   | Derived        | Configures tags behavior                                                 |
| `defaultTags`     | `readonly string[]`                   | `undefined`    | Initial uncontrolled tags                                                |
| `onChange`        | `((tags: readonly string[]) => void)` | `undefined`    | Callback invoked whenever the active value changes                       |
| `maxTags`         | `number`                              | `undefined`    | Configures max tags behavior                                             |
| `delimiters`      | `readonly string[]`                   | `undefined`    | Configures delimiters behavior                                           |
| `allowDuplicates` | `boolean`                             | `undefined`    | Configures allow duplicates behavior                                     |
| `reorderable`     | `boolean`                             | `undefined`    | Configures reorderable behavior                                          |
| `placeholder`     | `string`                              | `"Add tag..."` | Hint text shown while the input value is empty                           |
| `disabled`        | `boolean`                             | `undefined`    | Disables interaction and applies muted visual styling when `true`        |
| `invalid`         | `boolean`                             | `undefined`    | Applies error tone styling and `aria-invalid` semantics                  |
| `ariaLabel`       | `string`                              | `"Add tags"`   | Accessible label exposed to assistive technologies                       |
| `id`              | `string`                              | Derived        | Explicit element identifier used for label association and DOM targeting |
| `testId`          | `string`                              | `undefined`    | Stable `data-testid` selector for automated tests                        |
| `style`           | `PrimitiveStyle`                      | `undefined`    | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/tag-input/types/tag_input_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TagInputModel` and behavior in `TagInputController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.interaction.dragAndDrop`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.baseSize`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
