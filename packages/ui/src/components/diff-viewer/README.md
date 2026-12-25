# `DiffViewer`

`DiffViewer` renders a syntax-highlighted code diff viewer supporting unified and split comparison modes, collapsible context folds, and per-line review comment triggers. Exported from `@voloux/ui` and `@voloux/ui/surfaces`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { DiffViewer } from "@voloux/ui/surfaces";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <DiffViewer before="example" after="example" />
    </VolouxProvider>
  );
}
```

## Props

| Name           | Type                                    | Default         | Description                                                              |
| -------------- | --------------------------------------- | --------------- | ------------------------------------------------------------------------ |
| `before`       | `string`                                | Required        | Configures before behavior                                               |
| `after`        | `string`                                | Required        | Configures after behavior                                                |
| `mode`         | `DiffViewerMode`                        | `undefined`     | Configures mode behavior                                                 |
| `defaultMode`  | `DiffViewerMode`                        | `undefined`     | Initial uncontrolled mode                                                |
| `contextLines` | `number`                                | `3`             | Configures context lines behavior                                        |
| `title`        | `string`                                | `undefined`     | Primary heading content displayed in the header region                   |
| `onModeChange` | `((mode: DiffViewerMode) => void)`      | `undefined`     | Callback invoked on mode change                                          |
| `onAddComment` | `((target: DiffCommentTarget) => void)` | `undefined`     | Callback invoked on add comment                                          |
| `id`           | `string`                                | `undefined`     | Explicit element identifier used for label association and DOM targeting |
| `ariaLabel`    | `string`                                | `"Diff viewer"` | Accessible label exposed to assistive technologies                       |
| `testId`       | `string`                                | `undefined`     | Stable `data-testid` selector for automated tests                        |
| `style`        | `PrimitiveStyle`                        | `undefined`     | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/diff-viewer/types/diff_viewer_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `DiffViewerModel`, behavior in `DiffViewerController`, and style resolution in `DiffViewerStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Narrow containers:** Without room for two columns of code, the changed lines stand below each other and the choice of the mode is hidden.
- **Accessibility and keyboard support:** Automatically exposes `role="radio"`, `role="radiogroup"`, `role="region"`, `role="separator"`, `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
