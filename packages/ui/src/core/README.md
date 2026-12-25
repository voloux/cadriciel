# `@voloux/ui` Core Subsystem

Hosts twenty-six headless state machines, `MVC` base classes, desktop Electron bridges, formatting helpers, and geometry solvers shared across every platform. Entrypoint: `@voloux/ui/core`.

## Usage

```ts
import { AccessibilityMapper, BaseController, BaseModel, BaseStyleResolver } from "@voloux/ui/core";
```

## Exports and Scope

| Item                         | Role                                          |
| ---------------------------- | --------------------------------------------- |
| `AccessibilityMapper`        | Component or class                            |
| `BaseController`             | Controller                                    |
| `BaseModel`                  | Model                                         |
| `BaseStyleResolver`          | Style resolver                                |
| `BaseView`                   | View                                          |
| `BrowserNodeGuard`           | Component or class                            |
| `CalendarGridBuilder`        | Component or class                            |
| `ChartScaleEngine`           | Component or class                            |
| `CollectionController`       | Controller                                    |
| `CollectionModel`            | Model                                         |
| `ControlScopeContext`        | React context                                 |
| `CurrencyFormatter`          | Component or class                            |
| `DataTableController`        | Controller                                    |
| `DataTableModel`             | Model                                         |
| `DevDiagnosticsController`   | Controller                                    |
| `DisclosureController`       | Controller                                    |
| `DisclosureModel`            | Model                                         |
| `DurationFormatter`          | Component or class                            |
| `ElectronAdapterContext`     | React context                                 |
| `ElectronBridgeController`   | Controller                                    |
| `FloatingPositionController` | Controller                                    |
| `FormFieldController`        | Controller                                    |
| `useControlRegistration`     | Hook                                          |
| Additional exports           | 99 additional symbols in the subsystem barrel |

_Source: `packages/ui/src/core/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `BaseModel`, `CollectionModel`, `DataTableModel`, `DisclosureModel`, `FormFieldModel`, `InputModalityModel`, `InteractionModel`, `LiveAnnouncerModel`, `MediaPlaybackModel`, `OtpModel`, `OverlayStackModel`, `PresentationModel`, `RangeModel`, `RichTextEngineModel`, `RovingFocusModel`, `RuntimePlatformModel`, `SelectionModel`, `ShortcutRegistryModel`, `StreamingBufferModel`, `TemporalModel`, `ToastQueueModel`, `TooltipGroupModel`, `TreeModel`, `TypeaheadModel`, `UndoRedoModel`, behavior in `BaseController`, `CollectionController`, `DataTableController`, `DevDiagnosticsController`, `DisclosureController`, `ElectronBridgeController`, `FloatingPositionController`, `FormFieldController`, `GesturePhysicsController`, `InputModalityController`, `InteractionController`, `LiveAnnouncerController`, `MediaPlaybackController`, `OtpController`, `OverlayStackController`, `PresentationController`, `RangeController`, `RichTextEngineController`, `RovingFocusController`, `SelectionController`, `ShortcutRegistryController`, `StreamingBufferController`, `TemporalController`, `ToastQueueController`, `TooltipGroupController`, `TreeController`, `TypeaheadController`, `UndoRedoController`, `ViewportWindowController`, `useMvcController`, style resolution in `BaseStyleResolver`, and output serialization in `BaseView` under unidirectional `MVC` layer rules.
- **Accessibility and keyboard support:** Automatically handles `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `End`, `Home` keyboard interactions.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
