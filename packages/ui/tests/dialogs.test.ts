import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useState } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  ActionSheet,
  AlertDialog,
  BottomSheet,
  CommandPalette,
  Drawer,
  Lightbox,
  Modal,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

import type { OpenChangeDetails } from "../dist/core/index.js";

interface DialogProps {
  readonly open: boolean;
  readonly testId: string;
  readonly onOpenChange: (open: boolean, details?: OpenChangeDetails) => void;
}

const PICTURE = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";

/** Everything that covers the page until it is closed. */
const DIALOGS: Readonly<Record<string, (props: DialogProps) => ReactElement>> = {
  ActionSheet: (props) =>
    createElement(ActionSheet, { ...props, actions: [{ id: "copy", label: "Copy" }] }),
  AlertDialog: (props) => createElement(AlertDialog, { ...props, title: "Delete?" }),
  BottomSheet: (props) => createElement(BottomSheet, { ...props, title: "Details" }),
  CommandPalette: (props) =>
    createElement(CommandPalette, { ...props, items: [{ id: "copy", label: "Copy" }] }),
  Drawer: (props) => createElement(Drawer, { ...props, title: "Details" }),
  Lightbox: (props) =>
    createElement(Lightbox, { ...props, items: [{ id: "one", src: PICTURE, alt: "One" }] }),
  Modal: (props) => createElement(Modal, { ...props, swipeToDismiss: true, title: "Details" }),
};

/** Where a finger starts and how far it goes to close a dialog. AlertDialog ignores swipes. */
const SWIPES: Readonly<Record<string, readonly [string, number, number]>> = {
  ActionSheet: ['[role="dialog"]', 0, 300],
  BottomSheet: ['[data-testid="swiped-handle"]', 0, 300],
  CommandPalette: ['[role="dialog"]', 0, 300],
  Drawer: ['[role="dialog"]', 300, 0],
  Lightbox: ['[data-testid="swiped-viewport"]', 0, 300],
  Modal: ['[role="dialog"]', 0, 300],
};

/** Renders `element` in a page that takes the time for animations, unlike other test pages. */
function renderAnimated(element: ReactElement): ReturnType<typeof DomTestController.renderWeb> {
  const tree = DomTestController.renderWeb(element);
  Object.defineProperty(navigator, "userAgent", { configurable: true, value: "Chrome/134.0.0.0" });
  return tree;
}

/** Shows `dialog` above another one, and notes why each of them was closed. */
function useDialogStack(props: {
  readonly dialog: (props: DialogProps) => ReactElement;
  readonly reports: string[];
}): ReactElement {
  const [isOpen, setIsOpen] = useState({ around: true, above: true });
  const close =
    (name: keyof typeof isOpen) =>
    (open: boolean, details?: OpenChangeDetails): void => {
      props.reports.push(`${name}: ${details?.reason ?? "no reason"}`);
      setIsOpen((prev) => ({ ...prev, [name]: open }));
    };
  return createElement(
    VolouxProvider,
    null,
    createElement(
      Modal,
      { open: isOpen.around, title: "Around", onOpenChange: close("around") },
      props.dialog({ open: isOpen.above, testId: "above", onOpenChange: close("above") }),
    ),
  );
}

function pressEscape(): void {
  DomTestController.dispatchKey(document.activeElement ?? document.body, "Escape");
}

/** Puts a finger on an element, moves it by a distance, and lifts it. */
function swipe([selector, x, y]: readonly [string, number, number]): void {
  const target = document.querySelector(selector);
  assert.ok(target !== null);
  const steps: ReadonlyArray<readonly [string, number]> = [
    ["pointerdown", 0],
    ["pointermove", 0.2],
    ["pointermove", 0.6],
    ["pointermove", 1],
    ["pointerup", 1],
  ];
  for (const [type, part] of steps) {
    act(() => {
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          clientX: 200 + x * part,
          clientY: 200 + y * part,
          pointerId: 1,
          pointerType: "touch",
        }),
      );
    });
  }
}

await describe("Dialogs", async () => {
  for (const [name, dialog] of Object.entries(DIALOGS)) {
    // oxlint-disable-next-line no-await-in-loop -- the tests share one document
    await it(`leave Escape to the dialog below while they close: ${name}`, () => {
      const reports: string[] = [];
      const tree = renderAnimated(createElement(useDialogStack, { dialog, reports }));
      try {
        pressEscape();
        assert.deepEqual(reports, ["above: escape-key"]);
        const above = document.querySelector('[data-testid^="above"]');
        assert.ok(above?.closest("[inert]") !== null, "is still closing");
        pressEscape();
        pressEscape();
        assert.deepEqual(reports, ["above: escape-key", "around: escape-key"]);
      } finally {
        tree.unmount();
      }
    });
  }

  for (const [name, way] of Object.entries(SWIPES)) {
    // oxlint-disable-next-line no-await-in-loop -- the tests share one document
    await it(`report a swipe that closes them: ${name}`, () => {
      const reasons: Array<string | undefined> = [];
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          null,
          DIALOGS[name]?.({
            open: true,
            testId: "swiped",
            onOpenChange: (_open, details) => {
              reasons.push(details?.reason);
            },
          }),
        ),
      );
      try {
        swipe(way);
        assert.deepEqual(reasons, ["swipe-dismiss"]);
      } finally {
        tree.unmount();
      }
    });
  }
});
