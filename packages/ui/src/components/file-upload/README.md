# `FileUpload`

`FileUpload` renders a drag-and-drop and file-browser upload control featuring image thumbnail previews, MIME/extension accept validation, size and count limits, upload progress bars, and retry/remove actions. Exported from `@voloux/ui` and `@voloux/ui/selection`.

## Usage

```tsx
import { FileUpload } from "@voloux/ui/selection";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <FileUpload files={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type                                                                        | Default          | Description                                                              |
| ----------------- | --------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------ |
| `files`           | `readonly FileUploadItem[]`                                                 | Required         | Configures files behavior                                                |
| `accept`          | `readonly string[]`                                                         | `undefined`      | Configures accept behavior                                               |
| `maxSizeBytes`    | `number`                                                                    | `undefined`      | Configures max size bytes behavior                                       |
| `maxFiles`        | `number`                                                                    | `undefined`      | Configures max files behavior                                            |
| `multiple`        | `boolean`                                                                   | `undefined`      | Configures multiple behavior                                             |
| `reorderable`     | `boolean`                                                                   | `undefined`      | Configures reorderable behavior                                          |
| `disabled`        | `boolean`                                                                   | `undefined`      | Disables interaction and applies muted visual styling when `true`        |
| `dropzoneLabel`   | `string`                                                                    | `"Upload files"` | Configures dropzone label behavior                                       |
| `helperText`      | `string`                                                                    | `undefined`      | Configures helper text behavior                                          |
| `errorMessage`    | `string`                                                                    | `undefined`      | Configures error message behavior                                        |
| `onFilesAdded`    | `((files: readonly FileUploadCandidate[]) => void)`                         | `undefined`      | Callback invoked on files added                                          |
| `onFilesRejected` | `\| ((rejections: ReadonlyArray<{ readonly name: string; readonly reaso...` | `undefined`      | Callback invoked on files rejected                                       |
| `onReorderFiles`  | `((files: readonly FileUploadItem[]) => void)`                              | `undefined`      | Callback invoked on reorder files                                        |
| `onRemoveFile`    | `((fileId: string) => void)`                                                | `undefined`      | Callback invoked on remove file                                          |
| `onRetryFile`     | `((fileId: string) => void)`                                                | `undefined`      | Callback invoked on retry file                                           |
| `onBrowsePress`   | `(() => void)`                                                              | `undefined`      | Callback invoked on browse press                                         |
| `ariaLabel`       | `string`                                                                    | `"File upload"`  | Accessible label exposed to assistive technologies                       |
| `id`              | `string`                                                                    | Derived          | Explicit element identifier used for label association and DOM targeting |
| `testId`          | `string`                                                                    | `undefined`      | Stable `data-testid` selector for automated tests                        |
| `style`           | `PrimitiveStyle`                                                            | `undefined`      | Inline style overrides merged onto the root element                      |
| `ref`             | `Ref<unknown>`                                                              | `undefined`      | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/file-upload/types/file_upload_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `FileUploadModel` and behavior in `FileUploadController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.dragAndDrop`, `config.interaction.focusRing`, `config.layout.direction`, `config.motion.durationScale`, `config.surface.border`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="alert"`, `role="list"`, `role="listitem"`, `role="progressbar"`, `role="region"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
