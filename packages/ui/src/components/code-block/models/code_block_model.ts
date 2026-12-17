import { PresentationModel } from "@voloux/ui/core";

import type { CodeBlockOptions } from "../types/code_block_options.js";
import type { CodeBlockState } from "../types/code_block_state.js";
import type { CodeLineRange } from "../types/code_line_range.js";

export class CodeBlockModel extends PresentationModel<CodeBlockState> {
  constructor(options?: CodeBlockOptions) {
    const resolved: CodeBlockOptions = options ?? {
      addedLinesCount: 0,
      removedLinesCount: 0,
      systemReducedMotion: false,
      configReducedMotion: "system",
      durationScale: 1,
    };
    super(
      CodeBlockModel.#deriveState(resolved, {
        wrapped: resolved.wordWrap === true,
        wordWrapProp: resolved.wordWrap,
        expanded: resolved.defaultExpanded === true,
        wrapHovered: false,
        wrapFocused: false,
        copyHovered: false,
        copyFocused: false,
        expandHovered: false,
        expandFocused: false,
        hoveredLineKey: null,
        selectedRange: null,
        rovingLine: null,
      }),
    );
  }

  static #deriveState(
    options: CodeBlockOptions,
    interactive: {
      readonly wrapped: boolean;
      readonly wordWrapProp?: boolean | undefined;
      readonly expanded: boolean;
      readonly wrapHovered: boolean;
      readonly wrapFocused: boolean;
      readonly copyHovered: boolean;
      readonly copyFocused: boolean;
      readonly expandHovered: boolean;
      readonly expandFocused: boolean;
      readonly hoveredLineKey: string | null;
      readonly selectedRange: CodeLineRange | null;
      readonly rovingLine: number | null;
    },
  ): CodeBlockState {
    const reducedMotion =
      options.systemReducedMotion ||
      options.configReducedMotion === "instant" ||
      options.durationScale <= 0;
    const showLineNumbers = options.showLineNumbers !== false;
    const showWrapToggle = options.showWrapToggle !== false;
    const copyable = options.copyable !== false;
    const copyLabel = options.copyLabel ?? "Copy";
    const copiedLabel = options.copiedLabel ?? "Copied";
    const hasDiffMarkers = options.addedLinesCount > 0 || options.removedLinesCount > 0;
    const showHeader =
      (options.language !== undefined && options.language.length > 0) ||
      (options.title !== undefined && options.title.length > 0) ||
      showWrapToggle ||
      copyable;

    return {
      ready: true,
      ...interactive,
      reducedMotion,
      showLineNumbers,
      showWrapToggle,
      copyable,
      copyLabel,
      copiedLabel,
      hasDiffMarkers,
      showHeader,
    };
  }

  syncOptions(options: CodeBlockOptions): void {
    this.syncStateSilent((prev) => {
      // `wordWrap` seeds the toggle; follow later changes of the prop instead of ignoring them.
      const nextWrapped =
        options.wordWrap !== prev.wordWrapProp ? options.wordWrap === true : prev.wrapped;
      const next = CodeBlockModel.#deriveState(options, {
        wrapped: nextWrapped,
        wordWrapProp: options.wordWrap,
        expanded: prev.expanded,
        wrapHovered: prev.wrapHovered,
        wrapFocused: prev.wrapFocused,
        copyHovered: prev.copyHovered,
        copyFocused: prev.copyFocused,
        expandHovered: prev.expandHovered,
        expandFocused: prev.expandFocused,
        hoveredLineKey: prev.hoveredLineKey,
        selectedRange: prev.selectedRange,
        rovingLine: prev.rovingLine,
      });

      if (
        prev.ready === next.ready &&
        prev.wrapped === next.wrapped &&
        prev.wordWrapProp === next.wordWrapProp &&
        prev.reducedMotion === next.reducedMotion &&
        prev.showLineNumbers === next.showLineNumbers &&
        prev.showWrapToggle === next.showWrapToggle &&
        prev.copyable === next.copyable &&
        prev.copyLabel === next.copyLabel &&
        prev.copiedLabel === next.copiedLabel &&
        prev.hasDiffMarkers === next.hasDiffMarkers &&
        prev.showHeader === next.showHeader
      ) {
        return prev;
      }
      return next;
    });
  }

  toggleWrapped(): void {
    this.updateState((prev) => ({ ...prev, wrapped: !prev.wrapped }));
  }

  toggleExpanded(): void {
    this.updateState((prev) => ({ ...prev, expanded: !prev.expanded }));
  }

  setWrapHovered(wrapHovered: boolean): void {
    this.updateState((prev) =>
      prev.wrapHovered === wrapHovered ? prev : { ...prev, wrapHovered },
    );
  }

  setWrapFocused(wrapFocused: boolean): void {
    this.updateState((prev) =>
      prev.wrapFocused === wrapFocused ? prev : { ...prev, wrapFocused },
    );
  }

  setCopyHovered(copyHovered: boolean): void {
    this.updateState((prev) =>
      prev.copyHovered === copyHovered ? prev : { ...prev, copyHovered },
    );
  }

  setCopyFocused(copyFocused: boolean): void {
    this.updateState((prev) =>
      prev.copyFocused === copyFocused ? prev : { ...prev, copyFocused },
    );
  }

  setExpandHovered(expandHovered: boolean): void {
    this.updateState((prev) =>
      prev.expandHovered === expandHovered ? prev : { ...prev, expandHovered },
    );
  }

  setExpandFocused(expandFocused: boolean): void {
    this.updateState((prev) =>
      prev.expandFocused === expandFocused ? prev : { ...prev, expandFocused },
    );
  }

  setHoveredLineKey(hoveredLineKey: string | null): void {
    this.updateState((prev) =>
      prev.hoveredLineKey === hoveredLineKey ? prev : { ...prev, hoveredLineKey },
    );
  }

  clearHoveredLineKeyIf(key: string): void {
    this.updateState((prev) =>
      prev.hoveredLineKey === key ? { ...prev, hoveredLineKey: null } : prev,
    );
  }

  setSelectedRange(selectedRange: CodeLineRange | null): void {
    this.updateState((prev) => {
      if (
        prev.selectedRange?.start === selectedRange?.start &&
        prev.selectedRange?.end === selectedRange?.end
      ) {
        return prev;
      }
      return { ...prev, selectedRange };
    });
  }

  setRovingLine(rovingLine: number | null): void {
    this.updateState((prev) => (prev.rovingLine === rovingLine ? prev : { ...prev, rovingLine }));
  }
}
