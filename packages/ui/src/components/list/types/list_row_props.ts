import type { ReactNode } from "react";

import type { RovingFocusKey } from "@voloux/ui/core";

export interface ListRowProps {
  /** The place among all rows of the list, across its sections. */
  readonly index: number;
  readonly rowKey: string;
  /** The number of rows, for lists that do not render all of them. */
  readonly rowCount?: number | undefined;
  /** The height of a row, or the width of an item in a horizontal list. */
  readonly size: number | undefined;
  /** Rows that are placed by their number cut off content that is too tall instead of growing. */
  readonly isFixedSize: boolean;
  readonly isHorizontal: boolean;
  readonly hasDivider: boolean;
  readonly isSelectable: boolean;
  readonly isSelected: boolean;
  readonly isTabStop: boolean;
  readonly testId?: string | undefined;
  readonly onNode: (index: number, node: unknown) => void;
  readonly onFocus: (index: number) => void;
  readonly onSelect: (rowKey: string, extendsRange: boolean) => void;
  readonly onSelectAll?: (() => void) | undefined;
  readonly onMove: (key: RovingFocusKey, extendsRange: boolean) => void;
  readonly children?: ReactNode | undefined;
}
