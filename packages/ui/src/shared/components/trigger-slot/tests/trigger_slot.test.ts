import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, Fragment, useEffect, useState } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  TriggerController,
  TriggerSlot,
  useTrigger,
} from "../../../../../dist/shared/components/trigger-slot/index.js";

import type { ReactElement, ReactNode } from "react";

import type { TriggerKind } from "../../../../../dist/shared/components/trigger-slot/index.js";

interface ButtonProps {
  readonly onClick?: () => void;
}

interface WrapperProps {
  readonly children?: ReactNode;
}

function ownRow(): ReactElement {
  return createElement("b", null, "Row");
}

/** Hands on the press, but none of the attributes. */
function ownButton(props: ButtonProps): ReactElement {
  return createElement("button", { type: "button", onClick: props.onClick }, "Own");
}

function wrapper(props: WrapperProps): ReactElement {
  return createElement("i", { "data-wrapper": "" }, props.children);
}
wrapper.wrapsTrigger = true;

function useOpener(props: { readonly trigger: ReactNode; readonly onPress: () => void }) {
  const trigger = useTrigger(props.trigger);
  return createElement(TriggerSlot, {
    ariaExpanded: false,
    ariaHasPopup: "menu",
    id: "opener",
    onPress: props.onPress,
    testId: "opener",
    trigger,
  });
}

/** Draws the trigger, presses its control, and hands both to `check`. */
function withOpener(
  trigger: ReactNode,
  check: (control: HTMLElement, controls: readonly HTMLElement[]) => void,
): void {
  let presses = 0;
  const onPress = (): void => {
    presses += 1;
  };
  const tree = DomTestController.renderWeb(createElement(useOpener, { trigger, onPress }));
  try {
    const controls = tree.queryAll('button, [role="button"], [tabindex]');
    const [control] = controls;
    assert.ok(control !== undefined);
    act(() => {
      control.click();
    });
    assert.equal(presses, 1);
    assert.equal(control.id, "opener");
    assert.equal(control.getAttribute("aria-expanded"), "false");
    assert.equal(control.getAttribute("aria-haspopup"), "menu");
    check(control, controls);
  } finally {
    tree.unmount();
  }
}

await describe("TriggerSlot", async () => {
  await it("puts one button around content", () => {
    const contents = ["Text", 7, createElement("b", null, "Bold"), ["Two", " parts"]];
    for (const content of contents) {
      withOpener(content, (control, controls) => {
        assert.equal(controls.length, 1);
        assert.equal(control.tagName, "BUTTON");
        assert.equal(control.dataset["testid"], "opener");
      });
    }
    withOpener(createElement(ownRow), (control, controls) => {
      assert.equal(controls.length, 1);
      assert.equal(control.getAttribute("role"), "button");
      assert.equal(control.tabIndex, 0);
      assert.equal(control.textContent, "Row");
    });
  });

  await it("leaves the press to a control and gives it what its component keeps back", () => {
    const button = createElement("button", { type: "button" }, "Raw");
    const controls = [
      button,
      createElement(Fragment, null, button),
      createElement(ownButton),
      createElement(Fragment, null, createElement(ownButton)),
    ];
    for (const trigger of controls) {
      withOpener(trigger, (control, all) => {
        assert.equal(all.length, 1);
        assert.equal(control.tagName, "BUTTON");
      });
    }
  });

  await it("keeps a component that only wraps the trigger around it", () => {
    const triggers = [createElement(ownButton), createElement(ownRow), "Text"];
    for (const trigger of triggers) {
      withOpener(createElement(wrapper, null, trigger), (control, controls) => {
        assert.equal(controls.length, 1);
        const around = control.ownerDocument.querySelector("[data-wrapper]");
        assert.ok(around !== null);
        assert.ok(around.contains(control) || control.contains(around));
      });
    }
    const { content, wrappers } = TriggerController.unwrap(
      createElement(wrapper, null, createElement(Fragment, null, "Text")),
    );
    assert.equal(content, "Text");
    assert.equal(wrappers.length, 1);
  });

  await it("keeps a component mounted that draws its button later", async () => {
    let mounts = 0;
    let finish: (() => void) | undefined;
    function useLoadingButton(props: ButtonProps): ReactElement {
      const [isLoaded, setIsLoaded] = useState(false);
      useEffect(() => {
        mounts += 1;
        finish = () => {
          setIsLoaded(true);
        };
      }, []);
      return isLoaded ? createElement(ownButton, props) : createElement("b", null, "Loading");
    }
    let presses = 0;
    const tree = DomTestController.renderWeb(
      createElement(useOpener, {
        trigger: createElement(useLoadingButton),
        onPress: () => {
          presses += 1;
        },
      }),
    );
    try {
      assert.equal(tree.queryAll('[role="button"]').length, 1);
      await act(async () => {
        finish?.();
        await Promise.resolve();
      });
      assert.equal(tree.queryAll('[role="button"], [tabindex]').length, 0);
      const button = tree.query("button");
      assert.ok(button !== null);
      assert.equal(button.getAttribute("aria-expanded"), "false");
      act(() => {
        button.click();
      });
      assert.equal(presses, 1);
      assert.equal(mounts, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("asks the controls themselves on React Native, where nothing can be searched", () => {
    const kinds: TriggerKind[] = [];
    const controller = new TriggerController((kind) => {
      kinds.push(kind);
    });
    const removeFirst = controller.addControl();
    assert.deepEqual(kinds, []);
    controller.attachNode({ measure: () => null });
    const removeSecond = controller.addControl();
    removeFirst();
    removeSecond();
    assert.deepEqual(kinds, ["control", "control", "control", "unknown"]);
  });
});
