import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { ClipboardAdapterContext } from "../../../../../dist/primitives/context/clipboard_adapter_context.js";
import { useClipboard } from "../../../../../dist/primitives/hooks/use-clipboard/index.web.js";

import type { ReactElement } from "react";

await describe("useClipboard", async () => {
  await it("starts uncopied, copies via ClipboardAdapterContext, and resets after delay", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const written: string[] = [];
    let triggerCopy: ((text: string) => Promise<boolean>) | null = null;

    function useClipboardHarness(): ReactElement {
      const { copied, copy } = useClipboard(20);
      triggerCopy = copy;
      return createElement(Box, { testId: "clipboard-status" }, `copied:${String(copied)}`);
    }

    const tree = DomTestController.renderWeb(
      createElement(
        ClipboardAdapterContext,
        {
          value: {
            writeText: (value: string) => {
              written.push(value);
            },
          },
        },
        createElement(useClipboardHarness),
      ),
    );

    try {
      const status = tree.getByTestId("clipboard-status");
      assert.equal(status.textContent, "copied:false");

      let result = false;
      await act(async () => {
        if (triggerCopy !== null) {
          result = await triggerCopy("voloux-token");
        }
      });

      assert.equal(result, true);
      assert.deepEqual(written, ["voloux-token"]);
      assert.equal(status.textContent, "copied:true");

      act(() => {
        context.mock.timers.tick(19);
      });
      assert.equal(status.textContent, "copied:true");
      act(() => {
        context.mock.timers.tick(1);
      });
      assert.equal(status.textContent, "copied:false");
    } finally {
      tree.unmount();
    }
  });

  await it("returns false without throwing when the host clipboard adapter rejects", async () => {
    let triggerCopy: ((text: string) => Promise<boolean>) | null = null;

    function useFailingHarness(): ReactElement {
      const { copied, copy } = useClipboard(20);
      triggerCopy = copy;
      return createElement(Box, { testId: "clipboard-fail-status" }, `copied:${String(copied)}`);
    }

    const tree = DomTestController.renderWeb(
      createElement(
        ClipboardAdapterContext,
        {
          value: {
            writeText: async (): Promise<void> => {
              await Promise.resolve();
              throw new Error("denied");
            },
          },
        },
        createElement(useFailingHarness),
      ),
    );

    try {
      let ok = true;
      await act(async () => {
        if (triggerCopy !== null) {
          ok = await triggerCopy("secret");
        }
      });
      assert.equal(ok, false);
      assert.equal(tree.getByTestId("clipboard-fail-status").textContent, "copied:false");
    } finally {
      tree.unmount();
    }
  });
});
