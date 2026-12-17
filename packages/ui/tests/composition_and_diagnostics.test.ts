import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

import { act, createElement, createRef } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  composeEventHandlers,
  createOpenChangeDetails,
  DevDiagnosticsController,
  mergeProps,
} from "../dist/core/index.js";
import { Modal } from "../dist/index.js";
import { SlotPrimitive } from "../dist/primitives/index.web.js";
import { VolouxProvider } from "../dist/surface/index.web.js";

await describe("3.1 Composition, State Symmetry, Cancellation Metadata, and Diagnostics", async () => {
  await it("merges refs, className, style, and aria-* on SlotPrimitive without adding wrapper DOM nodes", () => {
    const outerRef = createRef<HTMLElement>();
    const innerRef = createRef<HTMLElement>();
    const order: string[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        SlotPrimitive,
        {
          ref: outerRef,
          slotProps: {
            className: "vx-slot",
            style: { color: "red" },
            "aria-label": "Merged Trigger",
            onClick: () => {
              order.push("internal");
            },
          },
        },
        createElement("button", {
          ref: innerRef,
          className: "consumer-btn",
          style: { fontWeight: 600 },
          "data-testid": "merged-btn",
          onClick: () => {
            order.push("consumer");
          },
        }),
      ),
    );

    try {
      // Only a single <button> inside container — zero wrapper nodes injected.
      assert.equal(tree.container.children.length, 1);
      const btn = tree.getByTestId("merged-btn");
      assert.equal(btn.tagName, "BUTTON");
      assert.equal(outerRef.current, btn);
      assert.equal(innerRef.current, btn);
      assert.equal(btn.getAttribute("aria-label"), "Merged Trigger");
      assert.ok((btn.getAttribute("class") ?? "").includes("consumer-btn"));
      assert.ok((btn.getAttribute("class") ?? "").includes("vx-slot"));

      act(() => {
        btn.click();
      });
      assert.deepEqual(order, ["consumer", "internal"]);
    } finally {
      tree.unmount();
    }
  });

  await it("aborts internal handler when consumer handler invokes event.preventDefault()", () => {
    const calls: string[] = [];
    const composed = composeEventHandlers<{
      defaultPrevented: boolean;
      preventDefault: () => void;
    }>(
      (event) => {
        calls.push("consumer");
        event.preventDefault();
      },
      () => {
        calls.push("internal");
      },
    );

    const fakeEvent = {
      defaultPrevented: false,
      preventDefault(): void {
        this.defaultPrevented = true;
      },
    };
    composed(fakeEvent);
    assert.deepEqual(calls, ["consumer"]);
    assert.equal(fakeEvent.defaultPrevented, true);

    const merged = mergeProps(
      { className: "base", style: { opacity: 1 } },
      { className: "override", style: { opacity: 0.5 } },
    );
    assert.equal(merged.className, "base override");
  });

  await it("passes structured OpenChangeDetails and honors details.cancel() on Modal", () => {
    const reasons: string[] = [];
    let closedCount = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Modal,
          {
            defaultOpen: true,
            portalDisabled: true,
            testId: "cancel-modal",
            title: "Unsaved changes",
            onOpenChange: (nextOpen, details) => {
              if (details !== undefined) {
                reasons.push(details.reason);
                if (details.reason === "escape-key") {
                  details.cancel();
                  return;
                }
              }
              if (!nextOpen) {
                closedCount += 1;
              }
            },
          },
          "Body text",
        ),
      ),
    );

    try {
      const dialog = tree.getByTestId("cancel-modal");
      DomTestController.dispatchKey(dialog, "Escape");
      assert.ok(reasons.includes("escape-key"));
      // Cancellation kept uncontrolled modal open.
      assert.ok(tree.query('[data-testid="cancel-modal"]') !== null);
      assert.equal(closedCount, 0);
    } finally {
      tree.unmount();
    }

    const details = createOpenChangeDetails("outside-press");
    assert.equal(details.reason, "outside-press");
    assert.equal(details.isCanceled, false);
    details.cancel();
    assert.equal(details.isCanceled, true);
  });

  await it("emits deduplicated dev diagnostics and suppresses them when disabled", () => {
    DevDiagnosticsController.resetForTests();
    const captured: string[] = [];
    const origWarn = console.warn;
    console.warn = (msg?: unknown): void => {
      captured.push(typeof msg === "string" ? msg : "");
    };

    try {
      DevDiagnosticsController.warnControlledSwitch("Modal", "open", false, true);
      DevDiagnosticsController.warnControlledSwitch("Modal", "open", false, true);
      DevDiagnosticsController.warnMissingAccessibleName("IconButton", "omits ariaLabel");
      DevDiagnosticsController.warnNestedInteractive("Card", "button");
      DevDiagnosticsController.warnUnstableVirtualRenderer("DataTable", "renderCell");

      assert.equal(captured.length, 4);
      assert.ok(captured[0]?.includes("uncontrolled to controlled") === true);

      DevDiagnosticsController.setEnabled(false);
      DevDiagnosticsController.warnContradictoryProps("Button", "disabled + loading");
      assert.equal(captured.length, 4);
    } finally {
      console.warn = origWarn;
      DevDiagnosticsController.resetForTests();
    }
  });

  await it("declares sideEffects: false and granular subpath exports in package.json", () => {
    const pkgPath = resolve(import.meta.dirname, "..", "package.json");
    const raw: unknown = JSON.parse(readFileSync(pkgPath, "utf8"));
    if (typeof raw !== "object" || raw === null) {
      assert.fail("Expected package.json root to be an object");
    }
    assert.equal(Reflect.get(raw, "sideEffects"), false);
    const exportsField: unknown = Reflect.get(raw, "exports");
    if (typeof exportsField !== "object" || exportsField === null) {
      assert.fail("Expected package.json exports to be an object");
    }
    for (const key of [
      ".",
      "./config",
      "./tokens",
      "./core",
      "./i18n",
      "./motion",
      "./surface",
      "./primitives",
      "./testing",
      "./forms",
      "./collections",
      "./overlays",
    ]) {
      assert.ok(
        Reflect.get(exportsField, key) !== undefined,
        `Expected subpath export "${key}" in package.json`,
      );
    }
  });
});
