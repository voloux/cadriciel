import { PresentationController } from "@voloux/ui/core";

import { CodeTokenizer, DomInteractionController } from "../../../shared/index.js";
import { CodeBlockModel } from "../models/code_block_model.js";
import { parseCodeLines } from "../utils/parse_code_lines.js";

import type { CodeSyntaxToken } from "../../../shared/index.js";
import type { CodeBlockOptions } from "../types/code_block_options.js";
import type { CodeBlockState } from "../types/code_block_state.js";
import type { CodeLineItem } from "../types/code_line_item.js";
import type { CodeLineRange } from "../types/code_line_range.js";

export class CodeBlockController extends PresentationController<CodeBlockState, CodeBlockModel> {
  #anchorLine: number | null = null;
  #lineTabStopElement: unknown = null;
  #pendingLineFocus = false;

  constructor(modelOrOptions?: CodeBlockModel | CodeBlockOptions) {
    super(
      modelOrOptions instanceof CodeBlockModel
        ? modelOrOptions
        : new CodeBlockModel(modelOrOptions),
    );
  }

  static parseLines(
    code: string,
    options?: {
      readonly highlightLines?: readonly number[] | undefined;
      readonly addedLines?: readonly number[] | undefined;
      readonly removedLines?: readonly number[] | undefined;
    },
  ): readonly CodeLineItem[] {
    return parseCodeLines(code, options);
  }

  static tokenizeLines(
    lines: readonly CodeLineItem[],
    language: string | undefined,
  ): ReadonlyMap<string, readonly CodeSyntaxToken[]> {
    const byKey = new Map<string, readonly CodeSyntaxToken[]>();
    for (const line of lines) {
      if (line.text.length > 0) {
        byKey.set(line.key, CodeTokenizer.tokenizeCodeLine(line.text, language));
      }
    }
    return byKey;
  }

  static resolveActiveCopyLabel(
    copied: boolean,
    copyLabel: string,
    copiedLabel: string,
    selectedRange: CodeLineRange | null,
  ): string {
    if (copied) {
      return copiedLabel;
    }
    if (selectedRange !== null) {
      return selectedRange.start === selectedRange.end
        ? `${copyLabel} L${String(selectedRange.start)}`
        : `${copyLabel} L${String(selectedRange.start)}–L${String(selectedRange.end)}`;
    }
    return copyLabel;
  }

  static resolveTabStopLine(
    rovingLine: number | null,
    selectedRange: CodeLineRange | null,
    visibleLines: readonly CodeLineItem[],
  ): number | null {
    const candidate = rovingLine ?? selectedRange?.start ?? null;
    if (candidate !== null && visibleLines.some((line) => line.number === candidate)) {
      return candidate;
    }
    return visibleLines[0]?.number ?? null;
  }

  static hasShiftKey(event: unknown): boolean {
    return (
      typeof event === "object" &&
      event !== null &&
      "shiftKey" in event &&
      typeof event.shiftKey === "boolean" &&
      event.shiftKey
    );
  }

  syncOptions(options: CodeBlockOptions): void {
    this.model.syncOptions(options);
  }

  setLineTabStopElement(node: unknown): void {
    this.#lineTabStopElement = node;
  }

  flushPendingLineFocus(): void {
    if (this.#pendingLineFocus) {
      this.#pendingLineFocus = false;
      DomInteractionController.focusDomElement(this.#lineTabStopElement);
    }
  }

  handleLineNumberClick(
    lineNumber: number,
    shiftKey: boolean,
    onTactile: (kind: "snap" | "selection") => void,
  ): void {
    const { selectedRange } = this.getState();
    if (shiftKey && this.#anchorLine !== null) {
      const start = Math.min(this.#anchorLine, lineNumber);
      const end = Math.max(this.#anchorLine, lineNumber);
      this.model.setSelectedRange({ start, end });
      onTactile("snap");
      return;
    }
    if (selectedRange?.start === lineNumber && selectedRange.end === lineNumber) {
      this.#anchorLine = null;
      this.model.setSelectedRange(null);
      onTactile("selection");
      return;
    }
    this.#anchorLine = lineNumber;
    this.model.setSelectedRange({ start: lineNumber, end: lineNumber });
    onTactile("selection");
  }

  moveRovingLine(targetLine: number, visibleLines: readonly CodeLineItem[]): boolean {
    if (!visibleLines.some((candidate) => candidate.number === targetLine)) {
      return false;
    }
    this.#pendingLineFocus = true;
    this.model.setRovingLine(targetLine);
    return true;
  }

  resolveCopyText(lines: readonly CodeLineItem[], fullCode: string): string {
    const { selectedRange } = this.getState();
    if (selectedRange === null) {
      return fullCode;
    }
    return lines
      .filter((line) => line.number >= selectedRange.start && line.number <= selectedRange.end)
      .map((line) => line.text)
      .join("\n");
  }

  copyCode(
    lines: readonly CodeLineItem[],
    fullCode: string,
    copy: (value: string) => Promise<boolean>,
    onCopied: () => void,
  ): void {
    const textToCopy = this.resolveCopyText(lines, fullCode);
    const runCopy = async (): Promise<void> => {
      const didCopy = await copy(textToCopy);
      if (didCopy) {
        onCopied();
      }
    };
    void runCopy();
  }

  toggleWrap(onTactile: () => void): void {
    this.model.toggleWrapped();
    onTactile();
  }

  toggleExpand(onTactile: () => void): void {
    this.model.toggleExpanded();
    onTactile();
  }

  setWrapHovered(hovered: boolean): void {
    this.model.setWrapHovered(hovered);
  }

  setWrapFocused(focused: boolean): void {
    this.model.setWrapFocused(focused);
  }

  setCopyHovered(hovered: boolean): void {
    this.model.setCopyHovered(hovered);
  }

  setCopyFocused(focused: boolean): void {
    this.model.setCopyFocused(focused);
  }

  setExpandHovered(hovered: boolean): void {
    this.model.setExpandHovered(hovered);
  }

  setExpandFocused(focused: boolean): void {
    this.model.setExpandFocused(focused);
  }

  setHoveredLineKey(key: string | null): void {
    this.model.setHoveredLineKey(key);
  }

  clearHoveredLineKeyIf(key: string): void {
    this.model.clearHoveredLineKeyIf(key);
  }

  setRovingLine(lineNumber: number | null): void {
    this.model.setRovingLine(lineNumber);
  }
}
