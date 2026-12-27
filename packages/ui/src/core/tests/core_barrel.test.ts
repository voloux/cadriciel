import assert from "node:assert/strict";
import { describe, it } from "node:test";

import * as CoreBarrel from "../../../dist/core/index.js";

const EXPECTED_CORE_EXPORTS = [
  "composeEventHandlers",
  "composeRefs",
  "isComposingKeyEvent",
  "mergeProps",
  "ControlScopeContext",
  "useControlRegistration",
  "DataTableController",
  "DataTableModel",
  "DevDiagnosticsController",
  "DisclosureController",
  "DisclosureModel",
  "createOpenChangeDetails",
  "ElectronAdapterContext",
  "ElectronBridgeController",
  "RuntimePlatformModel",
  "AccessibilityMapper",
  "CalendarGridBuilder",
  "ChartScaleEngine",
  "CurrencyFormatter",
  "DurationFormatter",
  "FuzzyMatcher",
  "LineDiffEngine",
  "LocaleNumberParser",
  "PhoneFormatter",
  "QrMatrixEncoder",
  "ScheduleOverlapSolver",
  "StrokeSmoother",
  "UnicodeTextHelper",
  "UrlSanitizer",
  "FloatingPositionController",
  "GesturePhysicsController",
  "NodeBoundsReader",
  "ViewportWindowController",
  "InputModalityController",
  "InputModalityModel",
  "InteractionController",
  "InteractionModel",
  "LiveAnnouncerController",
  "LiveAnnouncerModel",
  "BaseController",
  "BaseModel",
  "BaseStyleResolver",
  "BaseView",
  "BrowserNodeGuard",
  "NestedEventGuard",
  "CollectionController",
  "CollectionModel",
  "FormFieldController",
  "FormFieldModel",
  "MediaPlaybackController",
  "MediaPlaybackModel",
  "PresentationController",
  "PresentationModel",
  "TemporalController",
  "TemporalModel",
  "WebStyleNormalizer",
  "useMvcController",
  "NativeOverlayContext",
  "NativeOverlayController",
  "NativeOverlayModel",
  "NativeOverlayOutlet",
  "NativePressController",
  "NativeScrollAreaController",
  "NativeTouchController",
  "TouchActionResolver",
  "useNativePress",
  "useNativeScrollArea",
  "CssVariableResolver",
  "InheritedTextStyleContext",
  "NativeFlowContext",
  "NativeFlowResolver",
  "NativeGradientReader",
  "NativeGridController",
  "NativeGridTemplateParser",
  "NativeLengthResolver",
  "NativeLoopReader",
  "NativeScrollStyleResolver",
  "NativeStyleNormalizer",
  "NativeTextStyleResolver",
  "NativeTextWrapper",
  "NativeViewportContext",
  "SCREEN_FLOW",
  "OtpController",
  "OtpModel",
  "OverlayStackController",
  "OverlayStackModel",
  "RangeController",
  "RangeModel",
  "RichTextBlockFactory",
  "RichTextClipboardParser",
  "RichTextClipboardSerializer",
  "RichTextEditEngine",
  "RichTextEngineController",
  "RichTextEngineModel",
  "RichTextFormatEngine",
  "RichTextHistoryStack",
  "RichTextInlineEngine",
  "RichTextInputRuleEngine",
  "RichTextLinkSanitizer",
  "RichTextListNumbering",
  "RichTextMarkdownInlineParser",
  "RichTextMarkdownParser",
  "RichTextMarkdownSerializer",
  "RichTextPositionEngine",
  "RichTextSourceEditor",
  "RichTextSourceHighlighter",
  "RichTextTextBoundary",
  "RovingFocusController",
  "RovingFocusModel",
  "SelectionController",
  "SelectionModel",
  "ShortcutRegistryController",
  "ShortcutRegistryModel",
  "isBrowserShortcut",
  "matchesShortcutKey",
  "StreamingBufferController",
  "StreamingBufferModel",
  "ToastQueueController",
  "ToastQueueModel",
  "TooltipGroupController",
  "TooltipGroupModel",
  "TreeController",
  "TreeModel",
  "TypeaheadController",
  "TypeaheadModel",
  "UndoRedoController",
  "UndoRedoModel",
] as const;

await describe("@voloux/ui/core barrel", async () => {
  await it("exports every core controller, model, helper, and hook without undefined bindings", () => {
    const record: Readonly<Record<string, unknown>> = CoreBarrel;
    for (const exportName of EXPECTED_CORE_EXPORTS) {
      assert.equal(Object.hasOwn(record, exportName), true, `Missing core export: ${exportName}`);
      assert.notEqual(record[exportName], undefined, `Core export is undefined: ${exportName}`);
    }
    assert.equal(Object.keys(record).length, EXPECTED_CORE_EXPORTS.length);
  });

  await it("exposes constructible core controllers with BaseModel subscription contracts", () => {
    const controller = new CoreBarrel.DisclosureController({ mode: "single" });
    let notifications = 0;
    const unsubscribe = controller.subscribe(() => {
      notifications += 1;
    });

    controller.open("panel-1");
    assert.equal(controller.isOpen("panel-1"), true);
    assert.equal(notifications, 1);

    unsubscribe();
    controller.close("panel-1");
    assert.equal(controller.isOpen("panel-1"), false);
    assert.equal(notifications, 1);
  });
});
