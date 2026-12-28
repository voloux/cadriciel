import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CodeSyntaxToken } from "../../../shared/index.js";

export interface DiffViewerStyles {
  readonly frameStyle: PrimitiveStyle;
  readonly regionStyle: PrimitiveStyle;
  readonly headerRowStyle: PrimitiveStyle;
  readonly headerLeftStyle: PrimitiveStyle;
  readonly titleTextStyle: PrimitiveStyle;
  readonly statsGroupStyle: PrimitiveStyle;
  readonly additionsTextStyle: PrimitiveStyle;
  readonly deletionsTextStyle: PrimitiveStyle;
  readonly modeGroupStyle: PrimitiveStyle;
  readonly modeIndicatorBaseStyle: PrimitiveStyle;
  readonly bodyStyle: PrimitiveStyle;
  readonly splitSpanStyle: PrimitiveStyle;
  readonly splitDividerStyle: PrimitiveStyle;
  readonly splitHudStyle: PrimitiveStyle;
  readonly splitHudTextStyle: PrimitiveStyle;
  readonly foldedRowStyle: PrimitiveStyle;
  readonly foldedButtonStyle: PrimitiveStyle;
  readonly foldedTextStyle: PrimitiveStyle;
  readonly lineNumberStyle: PrimitiveStyle;
  readonly codeCellStyle: PrimitiveStyle;
  readonly codeTextStyle: PrimitiveStyle;
  readonly commentIconColor: string;
  readonly commentSpacerStyle: PrimitiveStyle;
  readonly resolveModeButtonStyle: (selected: boolean, indicatorReady: boolean) => PrimitiveStyle;
  readonly resolveModeButtonTextStyle: (selected: boolean) => PrimitiveStyle;
  readonly resolveSplitRowStyle: (isActiveHunk: boolean, isHovered: boolean) => PrimitiveStyle;
  readonly resolveSplitLeftCellStyle: (isRemoved: boolean) => PrimitiveStyle;
  readonly resolveSplitRightCellStyle: (isAdded: boolean) => PrimitiveStyle;
  readonly resolveCommentButtonStyle: (visible: boolean) => PrimitiveStyle;
  readonly resolveMarkerStyle: (kind: "equal" | "added" | "removed") => PrimitiveStyle;
  readonly resolveUnifiedRowStyle: (
    rowType: "equal" | "added" | "removed",
    isActiveHunk: boolean,
    isHovered: boolean,
    isDragSelected: boolean,
  ) => PrimitiveStyle;
  readonly resolveSyntaxColor: (kind: CodeSyntaxToken["kind"]) => string;
}
