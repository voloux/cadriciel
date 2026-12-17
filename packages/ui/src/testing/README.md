# `@voloux/ui` Testing Subsystem

Provides twelve first-party semantic component testing harnesses (`ButtonHarness`, `ModalHarness`, `SelectHarness`, `DataTableHarness`, and peers) built on `HarnessDomController`. Entrypoint: `@voloux/ui/testing`.

## Usage

```ts
import {
  AlertDialogHarness,
  ButtonHarness,
  ComboboxHarness,
  CommandPaletteHarness,
} from "@voloux/ui/testing";
```

## Exports and Scope

| Item                    | Role            |
| ----------------------- | --------------- |
| `AlertDialogHarness`    | Testing harness |
| `ButtonHarness`         | Testing harness |
| `ComboboxHarness`       | Testing harness |
| `CommandPaletteHarness` | Testing harness |
| `DataTableHarness`      | Testing harness |
| `DropdownMenuHarness`   | Testing harness |
| `FormFieldHarness`      | Testing harness |
| `HarnessDomController`  | Controller      |
| `ModalHarness`          | Testing harness |
| `SelectHarness`         | Testing harness |
| `TabsHarness`           | Testing harness |
| `ToastHarness`          | Testing harness |
| `TreeViewHarness`       | Testing harness |

_Source: `packages/ui/src/testing/index.ts`._

## Responsibilities

- **Architecture and state:** Separates behavior in `HarnessDomController` under unidirectional `MVC` layer rules.
- **Accessibility and keyboard support:** Automatically exposes `role="alert"`, `role="button"`, `role="cell"`, `role="checkbox"`, `role="columnheader"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
