import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useState } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  CheckboxGroup,
  CheckboxGroupController,
  CheckboxGroupModel,
} from "../../../../dist/components/checkbox-group/index.js";

import type { ReactElement } from "react";

import type { CheckboxGroupProps } from "../../../../dist/components/checkbox-group/index.js";

const SAMPLE_OPTIONS = [
  { value: "email", label: "Email" },
  { value: "sms", label: "SMS" },
  { value: "push", label: "Push" },
];

/** Space below the label and between the parts under it. */
const readGroup = (props: Partial<CheckboxGroupProps>): readonly string[] => {
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated" } },
      createElement(CheckboxGroup, {
        label: "News",
        options: [{ value: "a", label: "Weekly" }],
        testId: "news",
        ...props,
      }),
    ),
  );
  try {
    const legend = tree.container.querySelector("legend");
    const content = legend?.nextElementSibling;
    assert.ok(legend !== null && content instanceof globalThis.HTMLElement);
    return [legend.style.marginBottom, content.style.gap];
  } finally {
    tree.unmount();
  }
};

/** A group in an app that keeps the values itself, if it gives any. */
function useOwnedGroup(props: {
  readonly group: Partial<CheckboxGroupProps>;
  readonly reports: Array<readonly string[]>;
}): ReactElement {
  const [value, setValue] = useState(props.group.value);
  return createElement(CheckboxGroup, {
    options: SAMPLE_OPTIONS,
    selectAllLabel: "All channels",
    testId: "owned",
    ...props.group,
    value,
    onChange: (next: readonly string[]) => {
      props.reports.push(next);
      setValue((prev) => (prev === undefined ? undefined : next));
    },
  });
}

/** What the group reports while the options (or `select-all`) are pressed one after the other. */
const pressOptions = (
  group: Partial<CheckboxGroupProps>,
  presses: readonly string[],
): ReadonlyArray<readonly string[]> => {
  const reports: Array<readonly string[]> = [];
  const tree = DomTestController.renderWeb(
    createElement(VolouxProvider, null, createElement(useOwnedGroup, { group, reports })),
  );
  try {
    for (const press of presses) {
      const id = press === "select-all" ? press : `option-${press}`;
      act(() => {
        tree.getByTestId(`owned-${id}`).click();
      });
    }
    return reports;
  } finally {
    tree.unmount();
  }
};

/** Opacity of a disabled option together with everything around it. */
const readDisabledOpacity = (variant: CheckboxGroupProps["variant"]): number => {
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { interaction: { disabledOpacity: 0.5 } } },
      createElement(CheckboxGroup, {
        label: "News",
        options: [{ value: "a", label: "Weekly", disabled: true }],
        testId: "news",
        variant,
      }),
    ),
  );
  try {
    let opacity = 1;
    let element: HTMLElement | null = tree.getByTestId("news-option-a");
    while (element !== null) {
      const own = element.style.opacity;
      opacity *= own === "" ? 1 : Number(own);
      element = element.parentElement;
    }
    return opacity;
  } finally {
    tree.unmount();
  }
};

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

  await it("keeps chosen values that have no option at the moment", () => {
    for (const values of [
      { value: ["fax", "post"] },
      { value: undefined, defaultValue: ["fax", "post"] },
    ]) {
      assert.deepEqual(pressOptions(values, ["sms", "sms"]), [
        ["fax", "post", "sms"],
        ["fax", "post"],
      ]);
      assert.deepEqual(pressOptions(values, ["select-all", "select-all"]), [
        ["fax", "post", "email", "sms", "push"],
        ["fax", "post"],
      ]);
      // They count for the bounds like every other value.
      assert.deepEqual(pressOptions({ ...values, max: 3 }, ["sms", "push", "sms"]), [
        ["fax", "post", "sms"],
        ["fax", "post"],
      ]);
      assert.deepEqual(pressOptions({ ...values, max: 3 }, ["select-all"]), [
        ["fax", "post", "email"],
      ]);
    }
  });

  await it("changes only what was pressed", () => {
    assert.deepEqual(pressOptions({ value: ["push", "fax", "email"] }, ["sms", "push"]), [
      ["push", "fax", "email", "sms"],
      ["fax", "email", "sms"],
    ]);
  });

  await it("reports no change when a bound forbids one", () => {
    const value = ["email"];
    assert.deepEqual(pressOptions({ value, max: 1 }, ["sms"]), []);
    assert.deepEqual(pressOptions({ value, min: 1 }, ["email"]), []);
    assert.deepEqual(pressOptions({ value, max: 2 }, ["select-all", "select-all"]), [
      ["email", "sms"],
    ]);
    // More than the maximum was given, so a press can only take values away.
    assert.deepEqual(
      pressOptions({ value: ["email", "sms", "push"], max: 1 }, ["email", "email", "sms"]),
      [["sms", "push"], ["push"]],
    );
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
    assert.deepEqual(snapshots, [["c", "a"]]);
  });

  await it("fades a disabled option once, also in a card", () => {
    assert.equal(readDisabledOpacity(undefined), 0.5);
    assert.equal(readDisabledOpacity("card"), 0.5);
  });

  await it("keeps the same distance to its label as a radio group", () => {
    assert.deepEqual(readGroup({}), ["10px", "12px"]);
    assert.deepEqual(readGroup({ description: "Pick any." }), ["4px", "12px"]);
    // The gap of the consumer applies below the label, where it did before.
    assert.deepEqual(readGroup({ style: { gap: 20 } }), ["10px", "20px"]);
  });
});
