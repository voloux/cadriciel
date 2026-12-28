import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useState } from "react";

import { DomTestController } from "@voloux/test-utils";

import { InputModalityController } from "../dist/core/index.js";
import {
  Carousel,
  Lightbox,
  List,
  NumberInput,
  Pagination,
  PinPad,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement, ReactNode } from "react";

interface LimitCase {
  readonly name: string;
  readonly buttonId: string;
  readonly presses: number;
  readonly element: ReactElement;
}

function useOwnValue<T>(props: {
  readonly initial: T;
  readonly draw: (value: T, onChange: (next: T) => void) => ReactNode;
}): ReactNode {
  const [value, setValue] = useState(props.initial);
  return props.draw(value, setValue);
}

function numberCase(
  initial: number,
  draw: (value: number, onChange: (next: number) => void) => ReactNode,
): ReactElement {
  return createElement(useOwnValue<number>, { initial, draw });
}

function readButton(testId: string): HTMLButtonElement {
  const button = document.querySelector<HTMLButtonElement>(`button[data-testid="${testId}"]`);
  assert.ok(button !== null, testId);
  return button;
}

const drawPagination = (page: number, onPageChange: (next: number) => void): ReactNode =>
  createElement(Pagination, { page, onPageChange, totalPages: 3, testId: "x" });

const drawNumber = (value: number, onChange: (next: number) => void): ReactNode =>
  createElement(NumberInput, { ariaLabel: "Guests", max: 3, min: 1, onChange, testId: "x", value });

const carousel = createElement(Carousel, {
  initialIndex: 1,
  loop: false,
  slides: ["a", "b", "c"].map((id) => ({ id, content: id })),
  testId: "x",
});

const cases: readonly LimitCase[] = [
  { name: "Pagination", buttonId: "x-next", presses: 1, element: numberCase(2, drawPagination) },
  { name: "Pagination", buttonId: "x-prev", presses: 1, element: numberCase(2, drawPagination) },
  { name: "Carousel", buttonId: "x-next", presses: 1, element: carousel },
  { name: "Carousel", buttonId: "x-prev", presses: 1, element: carousel },
  { name: "NumberInput", buttonId: "x-increment", presses: 1, element: numberCase(2, drawNumber) },
  { name: "NumberInput", buttonId: "x-decrement", presses: 1, element: numberCase(2, drawNumber) },
  {
    name: "PinPad",
    buttonId: "x-backspace",
    presses: 2,
    element: createElement(PinPad, { defaultValue: "12", length: 4, testId: "x" }),
  },
  {
    name: "List",
    buttonId: "x-refresh",
    presses: 1,
    element: numberCase(0, (refreshes, onRefresh) =>
      createElement(List<string>, {
        items: ["a"],
        onRefresh: () => {
          onRefresh(refreshes + 1);
        },
        refreshing: refreshes > 0,
        renderItem: (item) => item,
        testId: "x",
      }),
    ),
  },
  {
    name: "Lightbox",
    buttonId: "x-zoom-in",
    presses: 4,
    element: createElement(Lightbox, {
      defaultOpen: true,
      items: [{ id: "1", src: "https://example.com/a.jpg", alt: "Photo" }],
      testId: "x",
    }),
  },
];

await describe("Buttons at the limit of what they do", async () => {
  for (const { name, buttonId, presses, element } of cases) {
    // oxlint-disable-next-line no-await-in-loop -- The cases share one document.
    await it(`keeps the keyboard on ${name} ${buttonId.slice(2)}`, () => {
      const tree = DomTestController.renderWeb(
        createElement(VolouxProvider, { config: { preset: "elevated" } }, element),
      );
      InputModalityController.resetForTests("keyboard");
      try {
        const button = readButton(buttonId);
        act(() => {
          button.focus();
        });
        for (let press = 0; press < presses; press += 1) {
          assert.equal(button.getAttribute("aria-disabled"), null, `before press ${String(press)}`);
          // The test DOM does not click a button on Enter, which some of them wait for.
          act(() => {
            if (
              button.dispatchEvent(
                new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
              )
            ) {
              button.click();
            }
          });
        }
        assert.equal(button.getAttribute("aria-disabled"), "true");
        assert.equal(button.disabled, false, "a disabled button would lose the focus");
        assert.ok(document.activeElement === button);

        act(() => {
          button.blur();
        });
        assert.equal(button.disabled, true);
      } finally {
        tree.unmount();
        InputModalityController.resetForTests();
      }
    });
  }
});
