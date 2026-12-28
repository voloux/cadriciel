# `@voloux/ui` Primitives Subsystem

Implements twenty-three cross-platform low-level primitives, four platform hooks, 2,078 embedded Bootstrap Icons, and adapter contexts for Web, React Native, and Electron. Entrypoint: `@voloux/ui/primitives`.

## Usage

```ts
import {
  AnchorLayerPrimitive,
  AudioPrimitive,
  AudioPrimitiveController,
  AudioPrimitiveModel,
  Box,
} from "@voloux/ui/primitives";
```

## Exports and Scope

| Item                             | Role                                          |
| -------------------------------- | --------------------------------------------- |
| `AnchorLayerPrimitive`           | Component or class                            |
| `AnchorLayerPrimitiveController` | Controller                                    |
| `AudioPrimitive`                 | Component or class                            |
| `AudioPrimitiveController`       | Controller                                    |
| `AudioPrimitiveModel`            | Model                                         |
| `Box`                            | Component or class                            |
| `BoxController`                  | Controller                                    |
| `BoxModel`                       | Model                                         |
| `ClipboardAdapterContext`        | React context                                 |
| `ClipboardController`            | Controller                                    |
| `ClipboardModel`                 | Model                                         |
| `ElectronAdapterContext`         | React context                                 |
| `ElectronBridgeController`       | Controller                                    |
| `FilePickerPrimitive`            | Component or class                            |
| `FilePickerPrimitiveController`  | Controller                                    |
| `FilePickerPrimitiveModel`       | Model                                         |
| `FocusScopeDepthContext`         | React context                                 |
| `FocusScopePrimitive`            | Component or class                            |
| `FocusScopePrimitiveController`  | Controller                                    |
| `FocusScopePrimitiveModel`       | Model                                         |
| `Icon`                           | Component or class                            |
| `IconAdapterContext`             | React context                                 |
| Additional exports               | 68 additional symbols in the subsystem barrel |

_Source: `packages/ui/src/primitives/index.web.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `AudioPrimitiveModel`, `BoxModel`, `ClipboardModel`, `FilePickerPrimitiveModel`, `FocusScopePrimitiveModel`, `IconModel`, `KeyboardHeightModel`, `MeasuredViewModel`, `MediaPrimitiveModel`, `OutsidePressModel`, `PortalPrimitiveModel`, `PressablePrimitiveModel`, `RuntimePlatformModel`, `SafeAreaPrimitiveModel`, `ScrollViewPrimitiveModel`, `StructuralIconModel`, `TextInputPrimitiveModel`, `TextPrimitiveModel`, `VectorCanvasModel`, `VideoPrimitiveModel`, `ViewportModel`, behavior in `AnchorLayerPrimitiveController`, `AudioPrimitiveController`, `BoxController`, `ClipboardController`, `DragOwnershipController`, `ElectronBridgeController`, `FilePickerPrimitiveController`, `FocusScopePrimitiveController`, `IconController`, `IconRegistryController`, `KeyboardHeightController`, `MeasuredViewController`, `MediaPrimitiveController`, `NativeStyleNormalizerController`, `OutsidePressController`, `PlatformDetectorController`, `PortalPrimitiveController`, `PressablePrimitiveController`, `RichTextDomInputController`, `RichTextDomSelectionController`, `RichTextInputPrimitiveController`, `SafeAreaPrimitiveController`, `ScrollViewPrimitiveController`, `StructuralIconController`, `TextInputPrimitiveController`, `TextPrimitiveController`, `VectorCanvasController`, `VideoPrimitiveController`, `ViewportController`, `ViewportKeyboardController`, style resolution in `RichTextInputStyleResolver`, and output serialization in `MeasuredView` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.geometry.density`, `config.icons`, `config.icons.autoMirrorDirectionalIcons`, `config.icons.defaultSize`, `config.interaction.focusRing`, `config.interaction.overlayOutsidePressMode` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="checkbox"`, `role="separator"`, `role="textbox"`.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
