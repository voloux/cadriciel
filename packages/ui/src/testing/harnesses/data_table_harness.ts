import { HarnessDomController } from "../controllers/harness_dom_controller.js";

import type { HarnessElementNode } from "../types/harness_element_node.js";
import type { HarnessKeyOptions } from "../types/harness_key_options.js";
import type { HarnessRootNode } from "../types/harness_root_node.js";

export class DataTableHarness {
  readonly #root: HarnessRootNode;
  readonly #testId: string | undefined;

  constructor(root: HarnessRootNode, testId?: string) {
    this.#root = root;
    this.#testId = testId;
  }

  getGrid(): HarnessElementNode {
    if (this.#testId !== undefined) {
      const container = HarnessDomController.getByTestId(this.#root, this.#testId);
      const grid = container.querySelector('[role="grid"], [role="treegrid"], [role="table"]');
      return grid ?? container;
    }
    const grid = this.#root.querySelector('[role="grid"], [role="treegrid"], [role="table"]');
    if (grid === null) {
      throw new Error("DataTable grid element was not found.");
    }
    return grid;
  }

  getHeaders(): readonly HarnessElementNode[] {
    return HarnessDomController.queryAllByRole(this.getGrid(), "columnheader");
  }

  getDataRows(): readonly HarnessElementNode[] {
    return HarnessDomController.queryAllByRole(this.getGrid(), "row").filter(
      (row) => row.querySelector('[role="columnheader"]') === null,
    );
  }

  getRowCount(): number {
    return this.getDataRows().length;
  }

  selectRowByIndex(index: number): void {
    const row = this.getDataRows()[index];
    if (row === undefined) {
      throw new Error(`DataTable row at index ${String(index)} was not found.`);
    }
    const checkbox = row.querySelector('[role="checkbox"], input[type="checkbox"]');
    HarnessDomController.click(checkbox ?? row);
  }

  getSelectedRowCount(): number {
    return this.getDataRows().filter((row) => row.getAttribute("aria-selected") === "true").length;
  }

  pressKeyOnCell(
    rowIndex: number,
    colIndex: number,
    key: string,
    options?: HarnessKeyOptions,
  ): void {
    const row = this.getDataRows()[rowIndex];
    if (row === undefined) {
      throw new Error(`DataTable row at index ${String(rowIndex)} was not found.`);
    }
    const cells = HarnessDomController.queryAll(row, '[role="gridcell"], [role="cell"]');
    const cell = cells[colIndex];
    if (cell === undefined) {
      throw new Error(
        `DataTable cell at (${String(rowIndex)}, ${String(colIndex)}) was not found.`,
      );
    }
    cell.focus();
    HarnessDomController.pressKey(cell, key, options);
  }
}
