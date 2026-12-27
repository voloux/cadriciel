import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { AnchoredPanel } from "../../../../../dist/shared/components/anchored-panel/index.js";

import type { ComponentProps, ReactElement } from "react";

type PanelProps = ComponentProps<typeof AnchoredPanel>;

function panelWith(
  props: Partial<Omit<PanelProps, "children" | "position">>,
  position: Partial<PanelProps["position"]> = {},
  control?: ReactElement,
): ReactElement {
  return createElement(
    VolouxProvider,
    { config: { preset: "elevated" } },
    control,
    createElement(
      AnchoredPanel,
      {
        ...props,
        position: {
          isOpen: true,
          isSheet: false,
          opensUpward: false,
          maxHeight: 280,
          transformOrigin: "top left",
          style: { position: "absolute", top: "100%", zIndex: 200 },
          onMeasure: () => undefined,
          ...position,
        },
      },
      createElement("button", { "data-testid": "option", type: "button" }, "Option"),
      createElement("input", { "data-testid": "filter" }),
    ),
  );
}

/** Whether the browser is kept from moving the focus to the pressed element. */
function keepsFocusAt(element: HTMLElement): boolean {
  const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
  act(() => {
    element.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

function readFocus(): string | null | undefined {
  return document.activeElement?.getAttribute("data-testid");
}

function pressEscape(): void {
  DomTestController.dispatchKey(document.activeElement ?? document.body, "Escape");
}

await describe("AnchoredPanel", async () => {
  await it("applies the position and reports the size of the panel to it", () => {
    const widths: number[] = [];
    const tree = DomTestController.renderWeb(createElement("div"));
    try {
      Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
        configurable: true,
        value: () => ({ x: 0, y: 0, left: 0, top: 0, width: 240, height: 120 }),
      });
      tree.rerender(
        panelWith(
          {},
          {
            onMeasure: (rect) => {
              widths.push(rect.width);
            },
          },
        ),
      );
      const placed = tree.queryAll("div").find((node) => node.style.top === "100%");
      assert.ok(placed !== undefined);
      assert.equal(placed.style.position, "absolute");
      assert.equal(placed.style.zIndex, "200");
      assert.ok(placed.contains(tree.getByTestId("option")));
      assert.ok(widths.length > 0);
      assert.ok(widths.every((width) => width === 240));
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, "getBoundingClientRect");
      tree.unmount();
    }
  });

  await it("leaves the focus in the control when an option is pressed, but not when a text field is", () => {
    for (const props of [{ keepsFocus: true }, { passive: true }]) {
      const tree = DomTestController.renderWeb(panelWith(props));
      try {
        assert.equal(keepsFocusAt(tree.getByTestId("option")), true);
        assert.equal(keepsFocusAt(tree.getByTestId("filter")), false);
      } finally {
        tree.unmount();
      }
    }

    const plain = DomTestController.renderWeb(panelWith({}));
    try {
      assert.equal(keepsFocusAt(plain.getByTestId("option")), false);
    } finally {
      plain.unmount();
    }
  });

  await it("closes on Escape when nothing in it has the focus, and gives it back to its control", () => {
    let closed = 0;
    const page = (isOpen: boolean): ReactElement =>
      createElement(
        "div",
        { "data-testid": "around", tabIndex: -1 },
        panelWith(
          {
            onRequestClose: () => {
              closed += 1;
            },
          },
          { isOpen },
          createElement("button", {
            "aria-expanded": isOpen,
            "data-testid": "control",
            type: "button",
          }),
        ),
      );
    const tree = DomTestController.renderWeb(page(true));
    try {
      // A press beside the controls gives the focus to what is around them, or to the page.
      act(() => {
        tree.getByTestId("around").focus();
      });
      pressEscape();
      assert.equal(closed, 1);
      assert.equal(readFocus(), "control");

      act(() => {
        tree.getByTestId("control").blur();
      });
      pressEscape();
      assert.equal(closed, 2);
      assert.equal(readFocus(), "control");

      tree.rerender(page(false));
      pressEscape();
      assert.equal(closed, 2, "it already leaves");
    } finally {
      tree.unmount();
    }
  });

  await it("shows a sheet without measuring it", () => {
    let measured = 0;
    const tree = DomTestController.renderWeb(
      panelWith(
        {},
        {
          isSheet: true,
          style: { position: "fixed", bottom: 0 },
          onMeasure: () => {
            measured += 1;
          },
        },
      ),
    );
    try {
      assert.ok(tree.getByTestId("option").isConnected);
      assert.equal(measured, 0);
    } finally {
      tree.unmount();
    }
  });
});
