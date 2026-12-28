import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { useActiveOptionScroll } from "../../../dist/hooks/use-active-option-scroll/index.js";
import { useAdaptivePresentation } from "../../../dist/hooks/use-adaptive-presentation/index.js";
import { useAnchoredPanel } from "../../../dist/hooks/use-anchored-panel/index.js";
import { useBodyScrollLock } from "../../../dist/hooks/use-body-scroll-lock/index.js";
import { useContentFit } from "../../../dist/hooks/use-content-fit/index.js";
import { useControlledOpen } from "../../../dist/hooks/use-controlled-open/index.js";
import { useDoubleTap } from "../../../dist/hooks/use-double-tap/index.js";
import { useFloatingPosition } from "../../../dist/hooks/use-floating-position/index.js";
import { useFocusRecovery } from "../../../dist/hooks/use-focus-recovery/index.js";
import { useFocusVisibleModality } from "../../../dist/hooks/use-focus-visible-modality/index.js";
import { useKeyboardShortcut } from "../../../dist/hooks/use-keyboard-shortcut/index.js";
import { useLongPress } from "../../../dist/hooks/use-long-press/index.js";
import { useMagneticHover } from "../../../dist/hooks/use-magnetic-hover/index.js";
import { useNarrowContainer } from "../../../dist/hooks/use-narrow-container/index.js";
import { useOpeningPress } from "../../../dist/hooks/use-opening-press/index.js";
import { useOptionWindow } from "../../../dist/hooks/use-option-window/index.js";
import { useOverflowMeasure } from "../../../dist/hooks/use-overflow-measure/index.js";
import { usePanelEscape } from "../../../dist/hooks/use-panel-escape/index.js";
import { usePinchPanZoom } from "../../../dist/hooks/use-pinch-pan-zoom/index.js";
import { usePressRipple } from "../../../dist/hooks/use-press-ripple/index.js";
import { usePullToRefresh } from "../../../dist/hooks/use-pull-to-refresh/index.js";
import { useResizeHandle } from "../../../dist/hooks/use-resize-handle/index.js";
import { useScrubDrag } from "../../../dist/hooks/use-scrub-drag/index.js";
import { useShakeOnInvalid } from "../../../dist/hooks/use-shake-on-invalid/index.js";
import { useStaggerDelay } from "../../../dist/hooks/use-stagger-delay/index.js";
import { useSwipeGesture } from "../../../dist/hooks/use-swipe-gesture/index.js";
import { useTactileFeedback } from "../../../dist/hooks/use-tactile-feedback/index.js";
import * as rootExports from "../../../dist/index.js";

await describe("root hooks exports", async () => {
  await it("exports all 10 public interaction hooks from the package root matching their hook modules", () => {
    const publicHooks = [
      ["useDoubleTap", rootExports.useDoubleTap, useDoubleTap],
      ["useFocusRecovery", rootExports.useFocusRecovery, useFocusRecovery],
      ["useKeyboardShortcut", rootExports.useKeyboardShortcut, useKeyboardShortcut],
      ["useLongPress", rootExports.useLongPress, useLongPress],
      ["usePinchPanZoom", rootExports.usePinchPanZoom, usePinchPanZoom],
      ["usePullToRefresh", rootExports.usePullToRefresh, usePullToRefresh],
      ["useResizeHandle", rootExports.useResizeHandle, useResizeHandle],
      ["useScrubDrag", rootExports.useScrubDrag, useScrubDrag],
      ["useSwipeGesture", rootExports.useSwipeGesture, useSwipeGesture],
      ["useTactileFeedback", rootExports.useTactileFeedback, useTactileFeedback],
    ] as const;

    for (const [name, rootFn, directFn] of publicHooks) {
      assert.equal(typeof rootFn, "function", `${name} must be exported as a function from root`);
      assert.strictEqual(rootFn, directFn, `${name} root export must match its hook module`);
    }
  });

  await it("exposes internal hooks from their own modules without leaking them onto the package root", () => {
    const internalHooks = [
      ["useActiveOptionScroll", useActiveOptionScroll],
      ["useAdaptivePresentation", useAdaptivePresentation],
      ["useAnchoredPanel", useAnchoredPanel],
      ["useBodyScrollLock", useBodyScrollLock],
      ["useContentFit", useContentFit],
      ["useControlledOpen", useControlledOpen],
      ["useFloatingPosition", useFloatingPosition],
      ["useFocusVisibleModality", useFocusVisibleModality],
      ["useMagneticHover", useMagneticHover],
      ["useNarrowContainer", useNarrowContainer],
      ["useOpeningPress", useOpeningPress],
      ["useOptionWindow", useOptionWindow],
      ["useOverflowMeasure", useOverflowMeasure],
      ["usePanelEscape", usePanelEscape],
      ["usePressRipple", usePressRipple],
      ["useShakeOnInvalid", useShakeOnInvalid],
      ["useStaggerDelay", useStaggerDelay],
    ] as const;

    for (const [name, hookFn] of internalHooks) {
      assert.equal(typeof hookFn, "function", `${name} must be exported from its hook module`);
      assert.equal(
        Object.hasOwn(rootExports, name),
        false,
        `${name} is an internal hook and should not be exported from root`,
      );
    }
  });
});
