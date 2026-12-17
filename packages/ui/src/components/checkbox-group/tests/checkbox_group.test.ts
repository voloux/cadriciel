import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  CheckboxGroup,
  CheckboxGroupController,
  CheckboxGroupModel,
} from "../../../../dist/components/checkbox-group/index.js";

const SAMPLE_OPTIONS = [
  { value: "email", label: "Email" },
  { value: "sms", label: "SMS" },
  { value: "push", label: "Push" },
];

await describe("CheckboxGroup", async () => {
  await it("orchestrates multi-select and select-all tri-state", () => {
    const snapshots: Array<readonly string[]> = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CheckboxGroup, {
          label: "Notifications",
          selectAllLabel: "All channels",
          options: SAMPLE_OPTIONS,
          defaultValue: ["email"],
          testId: "notify-group",
          onChange: (next: readonly string[]) => {
            snapshots.push(next);
          },
        }),
      ),
    );

    try {
      const selectAll = tree.getByTestId("notify-group-select-all");
      assert.equal(selectAll.getAttribute("aria-checked"), "mixed");

      act(() => {
        selectAll.click();
      });
      assert.equal(selectAll.getAttribute("aria-checked"), "true");

      act(() => {
        selectAll.click();
      });
      assert.equal(selectAll.getAttribute("aria-checked"), "false");
      assert.deepEqual(snapshots, [["email", "sms", "push"], []]);
    } finally {
      tree.unmount();
    }
  });

  await it("enforces min and max selection bounds", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(CheckboxGroup, {
          options: SAMPLE_OPTIONS,
          defaultValue: ["email"],
          min: 1,
          max: 2,
          variant: "card",
          testId: "bounded-group",
        }),
      ),
    );

    try {
      const email = tree.getByTestId("bounded-group-option-email");
      const sms = tree.getByTestId("bounded-group-option-sms");
      const push = tree.getByTestId("bounded-group-option-push");

      // Cannot deselect below min=1
      act(() => {
        email.click();
      });
      assert.equal(email.getAttribute("aria-checked"), "true");

      // Can select up to max=2
      act(() => {
        sms.click();
      });
      assert.equal(sms.getAttribute("aria-checked"), "true");

      // Cannot exceed max=2
      act(() => {
        push.click();
      });
      assert.equal(push.getAttribute("aria-checked"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("renders semantic fieldset and legend in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(CheckboxGroup, {
          label: "Channels",
          options: SAMPLE_OPTIONS,
          value: ["sms"],
        }),
      ),
    );
    assert.ok(html.includes("<fieldset"));
    assert.ok(html.includes("<legend"));
    assert.ok(html.includes("Channels"));
  });

  await it("keeps values held by disabled options when other options change", () => {
    const snapshots: Array<readonly string[]> = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CheckboxGroup, {
          label: "Notifications",
          selectAllLabel: "All channels",
          options: [
            { value: "email", label: "Email" },
            { value: "sms", label: "SMS", disabled: true },
            { value: "push", label: "Push" },
          ],
          defaultValue: ["sms"],
          testId: "locked-group",
          onChange: (next: readonly string[]) => {
            snapshots.push(next);
          },
        }),
      ),
    );

    try {
      act(() => {
        tree.getByTestId("locked-group-option-email").click();
      });
      assert.deepEqual([...(snapshots.at(-1) ?? [])].toSorted(), ["email", "sms"]);

      act(() => {
        tree.getByTestId("locked-group-option-email").click();
      });
      assert.deepEqual(snapshots.at(-1), ["sms"]);
      assert.equal(
        tree.getByTestId("locked-group-option-sms").getAttribute("aria-checked"),
        "true",
      );
    } finally {
      tree.unmount();
    }
  });

  await it("manages multi-selection and bounds via CheckboxGroupModel and CheckboxGroupController", () => {
    const snapshots: Array<readonly string[]> = [];
    const model = new CheckboxGroupModel({
      options: [{ value: "a" }, { value: "b" }, { value: "c", disabled: true }],
      initialValues: ["c"],
      min: 1,
      max: 2,
    });
    const controller = new CheckboxGroupController(model);
    controller.syncOptions({
      options: [{ value: "a" }, { value: "b" }, { value: "c", disabled: true }],
      controlled: false,
      min: 1,
      max: 2,
      onChange: (next) => {
        snapshots.push(next);
      },
    });

    controller.toggleOption("a");
    assert.deepEqual(controller.getState().values, ["c", "a"]);
    assert.equal(controller.getState().selectAllState, "indeterminate");
    controller.toggleOption("b");
    assert.deepEqual(controller.getState().values, ["c", "a"]);
    assert.equal(snapshots.length, 2);
  });
});
