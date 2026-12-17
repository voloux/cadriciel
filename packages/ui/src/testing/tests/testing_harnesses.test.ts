import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  AlertDialog,
  Button,
  Combobox,
  CommandPalette,
  DataTable,
  DropdownMenu,
  FormField,
  Modal,
  Select,
  Tabs,
  TextField,
  Toast,
  TreeView,
} from "../../../dist/index.js";
import { VolouxProvider } from "../../../dist/surface/index.web.js";
import {
  AlertDialogHarness,
  ButtonHarness,
  ComboboxHarness,
  CommandPaletteHarness,
  DataTableHarness,
  DropdownMenuHarness,
  FormFieldHarness,
  ModalHarness,
  SelectHarness,
  TabsHarness,
  ToastHarness,
  TreeViewHarness,
} from "../../../dist/testing/index.js";

await describe("3.10 First-Party @voloux/ui/testing Component Harnesses", async () => {
  await it("drives ButtonHarness, ModalHarness, and AlertDialogHarness semantically", () => {
    let pressed = 0;
    const btnTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Button,
          {
            testId: "h-btn",
            onPress: () => {
              pressed += 1;
            },
          },
          "Save",
        ),
      ),
    );
    try {
      const harness = new ButtonHarness(btnTree.container, "h-btn");
      assert.equal(harness.getLabel(), "Save");
      assert.equal(harness.isDisabled(), false);
      assert.equal(harness.isLoading(), false);
      act(() => {
        harness.press();
      });
      assert.equal(pressed, 1);
    } finally {
      btnTree.unmount();
    }

    const modalTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Modal,
          { defaultOpen: true, portalDisabled: true, testId: "h-modal", title: "Settings" },
          "Content",
        ),
      ),
    );
    try {
      const modal = new ModalHarness(modalTree.container, "h-modal");
      assert.equal(modal.isOpen(), true);
      assert.equal(modal.getTitle(), "Settings");
      act(() => {
        modal.closeWithEscape();
      });
    } finally {
      modalTree.unmount();
    }

    let cancelled = 0;
    const alertTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(AlertDialog, {
          open: true,
          portalDisabled: true,
          testId: "h-alert",
          title: "Confirm delete",
          tone: "danger",
          confirmPhrase: "YES",
          onCancel: () => {
            cancelled += 1;
          },
        }),
      ),
    );
    try {
      const alertHarness = new AlertDialogHarness(alertTree.container, "h-alert");
      assert.equal(alertHarness.isOpen(), true);
      assert.equal(alertHarness.isConfirmDisabled(), true);
      act(() => {
        alertHarness.cancel();
      });
      assert.equal(cancelled, 1);
    } finally {
      alertTree.unmount();
    }
  });

  await it("drives SelectHarness, ComboboxHarness, TabsHarness, and DropdownMenuHarness", () => {
    let selectedVal = "";
    const selectTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Select, {
          testId: "h-select",
          options: [
            { value: "us", label: "United States" },
            { value: "jp", label: "Japan" },
          ],
          onChange: (val) => {
            selectedVal = val;
          },
        }),
      ),
    );
    try {
      const harness = new SelectHarness(selectTree.container.ownerDocument.body, "h-select");
      act(() => {
        harness.open();
      });
      assert.equal(harness.isOpen(), true);
      act(() => {
        harness.selectOptionByText("Japan");
      });
      assert.equal(selectedVal, "jp");
    } finally {
      selectTree.unmount();
    }

    const comboTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Combobox, {
          testId: "h-combo",
          options: [
            { value: "react", label: "React" },
            { value: "solid", label: "Solid" },
          ],
        }),
      ),
    );
    try {
      const combo = new ComboboxHarness(comboTree.container.ownerDocument.body, "h-combo");
      act(() => {
        combo.typeQuery("");
      });
      assert.equal(combo.getInput().tagName.toUpperCase(), "INPUT");
      assert.equal(combo.getOptions().length, 2);
    } finally {
      comboTree.unmount();
    }

    const tabsTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Tabs, {
          testId: "h-tabs",
          defaultValue: "a",
          items: [
            { value: "a", label: "Overview", content: "One" },
            { value: "b", label: "Logs", content: "Two" },
          ],
        }),
      ),
    );
    try {
      const tabs = new TabsHarness(tabsTree.container, "h-tabs");
      assert.equal(tabs.getSelectedTabText(), "Overview");
      act(() => {
        tabs.selectTabByText("Logs");
      });
      assert.equal(tabs.getSelectedTabText(), "Logs");
    } finally {
      tabsTree.unmount();
    }

    let pickedMenu = "";
    const menuTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DropdownMenu, {
          testId: "h-menu",
          portalDisabled: true,
          trigger: createElement(Button, null, "Actions"),
          items: [
            {
              id: "dup",
              label: "Duplicate",
              onSelect: () => {
                pickedMenu = "dup";
              },
            },
          ],
        }),
      ),
    );
    try {
      const menu = new DropdownMenuHarness(menuTree.container, "h-menu");
      act(() => {
        menu.open();
      });
      assert.equal(menu.isOpen(), true);
      act(() => {
        menu.selectItemByText("Duplicate");
      });
      assert.equal(pickedMenu, "dup");
    } finally {
      menuTree.unmount();
    }
  });

  await it("drives DataTableHarness, FormFieldHarness, ToastHarness, CommandPaletteHarness, and TreeViewHarness", () => {
    const tableTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DataTable, {
          testId: "h-table",
          selectable: true,
          rows: [
            { id: "1", name: "Alpha" },
            { id: "2", name: "Beta" },
          ],
          getRowId: (r) => String(r["id"]),
          columns: [{ id: "name", header: "Name" }],
        }),
      ),
    );
    try {
      const dt = new DataTableHarness(tableTree.container, "h-table");
      assert.equal(dt.getHeaders().length, 2);
      assert.equal(dt.getRowCount(), 2);
      act(() => {
        dt.selectRowByIndex(0);
      });
      assert.equal(dt.getSelectedRowCount(), 1);
    } finally {
      tableTree.unmount();
    }

    const fieldTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          FormField.Root,
          { testId: "h-field", error: "Required field" },
          createElement(FormField.Label, null, "Username"),
          createElement(FormField.Control, null, createElement(TextField, null)),
          createElement(FormField.Error, null),
        ),
      ),
    );
    try {
      const ff = new FormFieldHarness(fieldTree.container, "h-field");
      assert.equal(ff.getLabelText(), "Username");
      assert.equal(ff.getErrorText(), "Required field");
      assert.equal(ff.isInvalid(), true);
    } finally {
      fieldTree.unmount();
    }

    let undoTriggered = 0;
    const toastTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Toast, {
          portalDisabled: true,
          items: [
            {
              id: "t1",
              title: "Deleted note",
              onUndo: () => {
                undoTriggered += 1;
              },
            },
          ],
        }),
      ),
    );
    try {
      const toast = new ToastHarness(toastTree.container);
      assert.ok(toast.getToastTexts().some((t) => t.includes("Deleted note")));
      act(() => {
        toast.triggerUndo();
      });
      assert.equal(undoTriggered, 1);
    } finally {
      toastTree.unmount();
    }

    let cmdRan = "";
    const cmdTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CommandPalette, {
          open: true,
          portalDisabled: true,
          testId: "h-cmd",
          items: [{ id: "deploy", label: "Deploy Now" }],
          onSelect: (item) => {
            cmdRan = item.id;
          },
        }),
      ),
    );
    try {
      const cmd = new CommandPaletteHarness(cmdTree.container, "h-cmd");
      assert.equal(cmd.isOpen(), true);
      assert.equal(cmd.getOptions().length, 1);
      act(() => {
        cmd.selectOptionByText("Deploy Now");
      });
      assert.equal(cmdRan, "deploy");
    } finally {
      cmdTree.unmount();
    }

    const treeViewTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TreeView, {
          testId: "h-tree",
          nodes: [{ id: "root", label: "Root", children: [{ id: "leaf", label: "Leaf" }] }],
        }),
      ),
    );
    try {
      const tv = new TreeViewHarness(treeViewTree.container, "h-tree");
      assert.equal(tv.getItems().length, 1);
      act(() => {
        tv.pressKeyOnItem("Root", "ArrowRight");
      });
      assert.equal(tv.getExpandedItems().length, 1);
      assert.equal(tv.getItems().length, 2);
    } finally {
      treeViewTree.unmount();
    }
  });
});
