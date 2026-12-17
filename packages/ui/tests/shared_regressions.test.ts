import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { DataTableController, PhoneFormatter } from "../dist/core/index.js";
import {
  Box,
  ClipboardAdapterContext,
  PortalPrimitive,
  PressablePrimitive,
  useClipboard,
} from "../dist/primitives/index.web.js";

import type { ReactElement } from "react";

function wrapperOf(testId: string): HTMLElement | null {
  return document.querySelector(`[data-testid="${testId}"]`)?.closest("[data-vx-portal]") ?? null;
}

function wheel(element: Element): boolean {
  const event = new Event("wheel", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "deltaY", { value: 40 });
  act(() => {
    element.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

await describe("shared primitive and core regressions", async () => {
  await it("does not press again when a consumer onKeyDown already handled Enter or Space", () => {
    let handledPresses = 0;
    let unhandledPresses = 0;
    let handledKeys = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(
          PressablePrimitive,
          {
            testId: "handled",
            onKeyDown: (event: { readonly key: string; readonly preventDefault: () => void }) => {
              if (event.key === "Enter" || event.key === " ") {
                handledKeys += 1;
                event.preventDefault();
              }
            },
            onPress: () => {
              handledPresses += 1;
            },
          },
          "Handled",
        ),
        createElement(
          PressablePrimitive,
          {
            testId: "unhandled",
            onKeyDown: () => {},
            onPress: () => {
              unhandledPresses += 1;
            },
          },
          "Unhandled",
        ),
      ),
    );

    try {
      DomTestController.dispatchKey(tree.getByTestId("handled"), "Enter");
      DomTestController.dispatchKey(tree.getByTestId("handled"), " ");
      assert.equal(handledKeys, 2);
      assert.equal(handledPresses, 0);

      DomTestController.dispatchKey(tree.getByTestId("unhandled"), "Enter");
      assert.equal(unhandledPresses, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("lets a Box wheel handler cancel the scroll and always calls the latest handler", () => {
    const calls: string[] = [];

    function renderBox(label: string | null): ReactElement {
      return createElement(
        Box,
        {
          testId: "wheel-box",
          ...(label === null
            ? {}
            : {
                onWheel: (event: { readonly preventDefault: () => void }) => {
                  calls.push(label);
                  event.preventDefault();
                },
              }),
        },
        "Wheel",
      );
    }

    const tree = DomTestController.renderWeb(renderBox("first"));
    try {
      assert.equal(wheel(tree.getByTestId("wheel-box")), true);
      tree.rerender(renderBox("second"));
      assert.equal(wheel(tree.getByTestId("wheel-box")), true);
      assert.deepEqual(calls, ["first", "second"]);

      // Removing the handler detaches the native listener.
      tree.rerender(renderBox(null));
      assert.equal(wheel(tree.getByTestId("wheel-box")), false);
      assert.deepEqual(calls, ["first", "second"]);
    } finally {
      tree.unmount();
    }
  });

  await it("stacks a portal opened inside another overlay above that overlay", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        PortalPrimitive,
        { layer: 400 },
        createElement(
          Box,
          { testId: "dialog", style: { position: "fixed", zIndex: 400 } },
          createElement(
            PortalPrimitive,
            { layer: 200 },
            createElement(
              Box,
              { testId: "menu", style: { position: "fixed", zIndex: 200 } },
              createElement(
                PortalPrimitive,
                null,
                createElement(Box, { testId: "submenu" }, "Submenu"),
              ),
            ),
          ),
        ),
      ),
    );

    try {
      // The top-level overlay is not wrapped in a stacking context...
      assert.equal(wrapperOf("dialog")?.style.zIndex, "");
      // ...but a menu portaled from inside it is lifted to the dialog's layer (400), where its
      // later document position paints it above the dialog despite its own z-index of 200.
      assert.equal(wrapperOf("menu")?.style.zIndex, "400");
      assert.equal(wrapperOf("menu")?.style.position, "relative");
      // Deeper portals keep at least the highest enclosing layer.
      assert.equal(wrapperOf("submenu")?.style.zIndex, "400");
      assert.notEqual(wrapperOf("menu"), wrapperOf("dialog"));
    } finally {
      tree.unmount();
    }
  });

  await it("neutralises spreadsheet formulas in CSV exports without touching numbers", () => {
    const table = new DataTableController<Record<string, unknown>>({
      rows: [
        { id: "1", note: '=HYPERLINK("https://example.test","Click")', amount: -12.5 },
        { id: "2", note: "+SUM(A1:A9)", amount: "-12.5" },
        { id: "3", note: "@cmd", amount: "+1e3" },
        { id: "4", note: "-2+3", amount: 10n },
        { id: "5", note: "plain, text", amount: new Date(Date.UTC(2026, 0, 2, 3, 4, 5)) },
      ],
      columns: [
        { id: "note", header: "Note" },
        { id: "amount", header: "Amount" },
      ],
      getRowId: (row) => String(row["id"]),
    });

    assert.deepEqual(table.exportCsv().split("\n"), [
      "Note,Amount",
      `"'=HYPERLINK(""https://example.test"",""Click"")",-12.5`,
      "'+SUM(A1:A9),-12.5",
      "'@cmd,+1e3",
      "'-2+3,10",
      '"plain, text",2026-01-02T03:04:05.000Z',
    ]);
  });

  await it("reads un-prefixed phone input as a national number", () => {
    // National numbers that happen to start with their own calling code.
    assert.equal(PhoneFormatter.normalizePhoneE164("91234 56789", "91").e164, "+919123456789");
    assert.equal(PhoneFormatter.normalizePhoneE164("6512 3456", "65").e164, "+6565123456");
    // A single trunk zero is dropped, except where it is part of the number (Italy).
    assert.equal(PhoneFormatter.normalizePhoneE164("020 7946 0958", "+44").e164, "+442079460958");
    assert.equal(PhoneFormatter.normalizePhoneE164("06 6982 1234", "39").e164, "+390669821234");
    // Explicit international forms ignore the default calling code.
    assert.equal(PhoneFormatter.normalizePhoneE164("+44 20 7946 0958", "1").e164, "+442079460958");
    assert.equal(PhoneFormatter.normalizePhoneE164("0044 20 7946 0958", "1").e164, "+442079460958");
    // North American numbers may already carry the leading 1.
    assert.equal(PhoneFormatter.normalizePhoneE164("1 (415) 555-2671", "1").e164, "+14155552671");
    assert.equal(PhoneFormatter.normalizePhoneE164("(415) 555-2671").e164, "+14155552671");
    assert.deepEqual(PhoneFormatter.normalizePhoneE164("12", "44"), { valid: false, e164: null });
    assert.deepEqual(PhoneFormatter.normalizePhoneE164("   "), { valid: false, e164: null });
  });

  await it("copies through a host clipboard adapter and reports adapter failures", async () => {
    const written: string[] = [];
    const results: boolean[] = [];
    let shouldFail = false;

    function useCopyHarness(): ReactElement {
      const { copied, copy } = useClipboard();
      return createElement(
        PressablePrimitive,
        {
          testId: "copy",
          onPress: () => {
            void copy("token-123").then((ok) => results.push(ok));
          },
        },
        copied ? "copied" : "idle",
      );
    }

    const tree = DomTestController.renderWeb(
      createElement(
        ClipboardAdapterContext,
        {
          value: {
            writeText: async (text: string): Promise<void> => {
              await Promise.resolve();
              if (shouldFail) {
                throw new Error("denied");
              }
              written.push(text);
            },
          },
        },
        createElement(useCopyHarness),
      ),
    );

    try {
      await act(async () => {
        tree.getByTestId("copy").click();
        await Promise.resolve();
        await Promise.resolve();
      });
      assert.deepEqual(written, ["token-123"]);
      assert.deepEqual(results, [true]);
      assert.equal(tree.getByTestId("copy").textContent, "copied");

      shouldFail = true;
      await act(async () => {
        tree.getByTestId("copy").click();
        await Promise.resolve();
        await Promise.resolve();
      });
      assert.deepEqual(written, ["token-123"]);
      assert.deepEqual(results, [true, false]);
    } finally {
      tree.unmount();
    }
  });
});
