import {
  BaseController,
  FuzzyMatcher,
  RichTextEngineController,
  RichTextLinkSanitizer,
} from "@voloux/ui/core";
import { PlatformDetectorController } from "@voloux/ui/primitives";

import { richTextToolbarActions } from "../constants/rich_text_toolbar_actions.js";
import { RichTextEditorModel } from "../models/rich_text_editor_model.js";

import type {
  RichTextCommand,
  RichTextEngineState,
  RichTextFormattingState,
} from "@voloux/ui/core";
import type { RichTextInputKeyEvent } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { RichTextEditorOptions } from "../types/rich_text_editor_options.js";
import type { RichTextEditorState } from "../types/rich_text_editor_state.js";
import type { RichTextEditorSyncOptions } from "../types/rich_text_editor_sync_options.js";
import type { RichTextLinkDraft } from "../types/rich_text_link_draft.js";
import type { RichTextSlashMenuState } from "../types/rich_text_slash_menu_state.js";
import type { RichTextToolbarAction } from "../types/rich_text_toolbar_action.js";
import type { RichTextToolbarActionId } from "../types/rich_text_toolbar_action_id.js";
import type { RichTextToolbarVariant } from "../types/rich_text_toolbar_variant.js";
import type { SlashCommandItem } from "../types/slash_command_item.js";

/**
 * Coordinates the editor chrome (toolbar, shortcuts, slash menu, link popover) around the headless
 * {@link RichTextEngineController}, which owns the document and its Markdown value.
 */
export class RichTextEditorController extends BaseController<
  RichTextEditorState,
  RichTextEditorModel
> {
  static readonly #CLOSED_SLASH_MENU: RichTextSlashMenuState = {
    open: false,
    items: [],
    activeIndex: 0,
    key: null,
    query: "",
  };

  /** Actions that toggle inline marks, which code blocks do not support. */
  static readonly #INLINE_ACTIONS: ReadonlySet<RichTextToolbarActionId> = new Set([
    "bold",
    "italic",
    "underline",
    "strike",
    "code",
    "link",
  ]);

  /** Shortcuts the input surface or the browser already implement. */
  static readonly #SURFACE_SHORTCUTS: ReadonlySet<RichTextToolbarActionId> = new Set([
    "undo",
    "redo",
    "indent",
    "outdent",
  ]);

  readonly engine: RichTextEngineController;

  constructor(options: RichTextEditorOptions) {
    super(new RichTextEditorModel());
    this.engine = new RichTextEngineController(options);
  }

  // ---------------------------------------------------------------------------------------
  // Synchronization and focus
  // ---------------------------------------------------------------------------------------

  syncOptions(options: RichTextEditorSyncOptions): void {
    this.engine.syncOptions({
      controlled: options.controlled,
      value: options.value,
      disabled: options.disabled,
      readOnly: options.readOnly,
      maxLength: options.maxLength,
      onChange: options.onChange,
    });
    this.model.syncFlags(options.disabled, options.readOnly, options.invalid);
  }

  setFocused(focused: boolean): void {
    this.model.setFocused(focused);
  }

  setHoveredControl(id: string | null): void {
    this.model.setHoveredControl(id);
  }

  setPressedControl(id: string | null): void {
    this.model.setPressedControl(id);
  }

  setToolbarFocusIndex(index: number): void {
    this.model.setToolbarFocusIndex(index);
  }

  /** Moves the toolbar's roving tab stop for arrow, Home, and End keys; returns the new index. */
  static nextToolbarIndex(key: string, current: number, count: number): number | null {
    if (count === 0) {
      return null;
    }
    switch (key) {
      case "ArrowRight":
      case "ArrowDown": {
        return (current + 1) % count;
      }
      case "ArrowLeft":
      case "ArrowUp": {
        return (current - 1 + count) % count;
      }
      case "Home": {
        return 0;
      }
      case "End": {
        return count - 1;
      }
      default: {
        return null;
      }
    }
  }

  /** Focuses a platform node handed out by a primitive ref (DOM element or native view). */
  static focusNode(node: unknown): void {
    if (typeof node !== "object" || node === null) {
      return;
    }
    const focus: unknown = Reflect.get(node, "focus");
    if (typeof focus === "function") {
      Reflect.apply(focus, node, []);
    }
  }

  /** Never fires: the platform cannot change during a session. */
  static subscribeToPlatform(): () => void {
    return RichTextEditorController.#unsubscribe;
  }

  static #unsubscribe(): void {
    // Nothing to release.
  }

  static serverPlatformSnapshot(): boolean {
    return false;
  }

  static clientPlatformSnapshot(): boolean {
    return PlatformDetectorController.isApplePlatform();
  }

  deriveSurfaceState(): SurfaceInteractionState {
    return this.model.deriveSurfaceState();
  }

  isEditable(): boolean {
    const engine = this.engine.getState();
    return !engine.disabled && !engine.readOnly;
  }

  // ---------------------------------------------------------------------------------------
  // Toolbar
  // ---------------------------------------------------------------------------------------

  static toolbarActions(variant: RichTextToolbarVariant): readonly RichTextToolbarAction[] {
    if (variant === "none") {
      return [];
    }
    return variant === "compact"
      ? richTextToolbarActions.filter((action) => action.compact)
      : richTextToolbarActions;
  }

  /** Keeps pointer presses on chrome from moving focus out of the text surface (web). */
  static preventDefault(event: { readonly preventDefault: () => void }): void {
    event.preventDefault();
  }

  /** Whether the action is a toggle that exposes `aria-pressed`. */
  static isToggleAction(id: RichTextToolbarActionId): boolean {
    return (
      id !== "undo" &&
      id !== "redo" &&
      id !== "divider" &&
      id !== "indent" &&
      id !== "outdent" &&
      id !== "clearFormatting"
    );
  }

  static isActionActive(id: RichTextToolbarActionId, formatting: RichTextFormattingState): boolean {
    switch (id) {
      case "bold":
      case "italic":
      case "underline":
      case "strike":
      case "code": {
        return formatting.marks.includes(id);
      }
      case "link": {
        return formatting.link !== undefined;
      }
      case "paragraph":
      case "heading1":
      case "heading2":
      case "heading3":
      case "bullet":
      case "ordered":
      case "task":
      case "quote": {
        return formatting.blockType === id;
      }
      case "codeBlock": {
        return formatting.blockType === "code";
      }
      case "undo":
      case "redo":
      case "outdent":
      case "indent":
      case "divider":
      case "clearFormatting": {
        return false;
      }
    }
  }

  static isActionEnabled(
    id: RichTextToolbarActionId,
    state: Readonly<RichTextEngineState>,
  ): boolean {
    if (state.disabled || state.readOnly) {
      return false;
    }
    if (RichTextEditorController.#INLINE_ACTIONS.has(id) && state.formatting.inCodeBlock) {
      return false;
    }
    switch (id) {
      case "undo": {
        return state.canUndo;
      }
      case "redo": {
        return state.canRedo;
      }
      case "indent": {
        return state.formatting.canIndent;
      }
      case "outdent": {
        return state.formatting.canOutdent;
      }
      default: {
        return true;
      }
    }
  }

  static #commandFor(id: RichTextToolbarActionId): RichTextCommand | null {
    switch (id) {
      case "bold":
      case "italic":
      case "underline":
      case "strike":
      case "code": {
        return { type: "toggleMark", mark: id };
      }
      case "paragraph": {
        return { type: "setBlockType", blockType: "paragraph" };
      }
      case "heading1":
      case "heading2":
      case "heading3":
      case "bullet":
      case "ordered":
      case "task":
      case "quote": {
        return { type: "toggleBlockType", blockType: id };
      }
      case "codeBlock": {
        return { type: "toggleBlockType", blockType: "code" };
      }
      case "indent":
      case "outdent":
      case "undo":
      case "redo":
      case "clearFormatting": {
        return { type: id };
      }
      case "divider": {
        return { type: "insertDivider" };
      }
      case "link": {
        return null;
      }
    }
  }

  /**
   * Runs a toolbar action. Returns `true` when focus should return to the text surface (the link
   * action keeps focus in its popover instead).
   */
  runAction(id: RichTextToolbarActionId): boolean {
    if (!RichTextEditorController.isActionEnabled(id, this.engine.getState())) {
      return false;
    }
    const command = RichTextEditorController.#commandFor(id);
    if (command === null) {
      this.openLinkEditor();
      return false;
    }
    this.engine.execute(command);
    return true;
  }

  // ---------------------------------------------------------------------------------------
  // Slash menu
  // ---------------------------------------------------------------------------------------

  static slashKey(state: Readonly<RichTextEngineState>): string | null {
    const query = state.slashQuery;
    if (query === null) {
      return null;
    }
    if (state.mode === "source") {
      return `source:${String(state.sourceSelection.start - query.length)}`;
    }
    const focus = state.selection.focus;
    return `${String(focus.block)}:${String(focus.offset - query.length)}`;
  }

  static filterSlashCommands(
    commands: readonly SlashCommandItem[],
    query: string,
  ): readonly SlashCommandItem[] {
    if (query.trim().length === 0) {
      return commands;
    }
    return FuzzyMatcher.fuzzyFilterItems(commands, query, (item) =>
      [item.label, ...(item.keywords ?? [])].join(" "),
    ).map((match) => match.item);
  }

  /** Derives the slash menu for the current caret (closed unless a fresh `/query` is active). */
  resolveSlashMenu(
    engine: Readonly<RichTextEngineState>,
    commands: readonly SlashCommandItem[] | false,
  ): RichTextSlashMenuState {
    const ui = this.getState();
    const key = RichTextEditorController.slashKey(engine);
    if (
      commands === false ||
      key === null ||
      engine.slashQuery === null ||
      !ui.focused ||
      engine.disabled ||
      engine.readOnly ||
      engine.composing ||
      ui.dismissedSlashKey === key
    ) {
      return RichTextEditorController.#CLOSED_SLASH_MENU;
    }
    const query = engine.slashQuery;
    const items = RichTextEditorController.filterSlashCommands(commands, query);
    if (items.length === 0) {
      return RichTextEditorController.#CLOSED_SLASH_MENU;
    }
    const activeIndex =
      ui.slashIndexQuery === query ? Math.min(ui.activeSlashIndex, items.length - 1) : 0;
    return { open: true, items, activeIndex, key, query };
  }

  setActiveSlashIndex(index: number, query: string): void {
    this.model.setActiveSlashIndex(index, query);
  }

  runSlashCommand(item: SlashCommandItem): void {
    this.engine.executeSlashCommand(item.command);
  }

  // ---------------------------------------------------------------------------------------
  // Links
  // ---------------------------------------------------------------------------------------

  openLinkEditor(): void {
    const state = this.engine.getState();
    if (state.disabled || state.readOnly || state.formatting.inCodeBlock) {
      return;
    }
    const existing = state.formatting.link;
    const collapsed =
      state.mode === "source"
        ? state.sourceSelection.start === state.sourceSelection.end
        : state.selection.anchor.block === state.selection.focus.block &&
          state.selection.anchor.offset === state.selection.focus.offset;
    this.model.setLinkDraft({
      href: existing ?? "",
      text: "",
      needsText: existing === undefined && collapsed,
      editing: existing !== undefined,
    });
  }

  updateLinkDraft(patch: Partial<Pick<RichTextLinkDraft, "href" | "text">>): void {
    const draft = this.getState().linkDraft;
    if (draft !== null) {
      this.model.setLinkDraft({ ...draft, ...patch });
    }
  }

  closeLinkEditor(): void {
    this.model.setLinkDraft(null);
  }

  /** Applies the draft link; returns `false` (keeping the popover open) for an invalid URL. */
  applyLinkDraft(): boolean {
    const draft = this.getState().linkDraft;
    if (draft === null) {
      return false;
    }
    const raw = draft.href.trim();
    if (raw.length === 0) {
      if (draft.editing) {
        this.engine.execute({ type: "setLink", href: null });
      }
      this.closeLinkEditor();
      return true;
    }
    const href = RichTextLinkSanitizer.normalizeUserInput(raw);
    if (href === undefined) {
      return false;
    }
    const text = draft.text.trim().length > 0 ? draft.text : raw;
    this.engine.execute(
      draft.needsText ? { type: "setLink", href, text } : { type: "setLink", href },
    );
    this.closeLinkEditor();
    return true;
  }

  removeLink(): void {
    this.engine.execute({ type: "setLink", href: null });
    this.closeLinkEditor();
  }

  static isValidLinkInput(input: string): boolean {
    const trimmed = input.trim();
    return trimmed.length === 0 || RichTextLinkSanitizer.normalizeUserInput(trimmed) !== undefined;
  }

  // ---------------------------------------------------------------------------------------
  // Keyboard
  // ---------------------------------------------------------------------------------------

  static #keyMatches(event: RichTextInputKeyEvent, key: string): boolean {
    if (/^\d$/u.test(key)) {
      return event.code === `Digit${key}` || (event.code.length === 0 && event.key === key);
    }
    if (key === ".") {
      return event.code === "Period" || event.key === "." || event.key === ">";
    }
    if (key === "\\") {
      return event.code === "Backslash" || event.key === "\\";
    }
    if (key.length === 1) {
      return (
        event.code === `Key${key.toUpperCase()}` || event.key.toLowerCase() === key.toLowerCase()
      );
    }
    return event.key === key;
  }

  /** Matches `Mod+Shift+Alt+Key` notation, where `Mod` is Command on Apple platforms. */
  static matchesShortcut(event: RichTextInputKeyEvent, shortcut: string, apple: boolean): boolean {
    const parts = shortcut.split("+");
    const key = parts.at(-1) ?? "";
    const wantsMod = parts.includes("Mod");
    const mod = apple ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
    const noMod = !event.metaKey && !event.ctrlKey;
    return (
      (wantsMod ? mod : noMod) &&
      event.shiftKey === parts.includes("Shift") &&
      event.altKey === parts.includes("Alt") &&
      RichTextEditorController.#keyMatches(event, key)
    );
  }

  /** Renders shortcut notation for tooltips (`⌘⇧X` on Apple platforms, `Ctrl+Shift+X` elsewhere). */
  static shortcutLabel(shortcut: string, apple: boolean): string {
    const parts = shortcut.split("+");
    if (apple) {
      const symbols: Readonly<Record<string, string>> = {
        Mod: "⌘",
        Shift: "⇧",
        Alt: "⌥",
        Tab: "⇥",
      };
      return parts.map((part) => symbols[part] ?? part.toUpperCase()).join("");
    }
    return parts.map((part) => (part === "Mod" ? "Ctrl" : part)).join("+");
  }

  #moveSlash(menu: RichTextSlashMenuState, delta: number): void {
    const count = menu.items.length;
    this.model.setActiveSlashIndex((menu.activeIndex + delta + count) % count, menu.query);
  }

  #handleSlashKey(event: RichTextInputKeyEvent, menu: RichTextSlashMenuState): boolean {
    const plain = !event.metaKey && !event.ctrlKey && !event.altKey;
    if (!plain) {
      return false;
    }
    switch (event.key) {
      case "ArrowDown": {
        this.#moveSlash(menu, 1);
        return true;
      }
      case "ArrowUp": {
        this.#moveSlash(menu, -1);
        return true;
      }
      case "Enter":
      case "Tab": {
        if (event.shiftKey) {
          return false;
        }
        const item = menu.items[menu.activeIndex];
        if (item !== undefined) {
          this.runSlashCommand(item);
        }
        return true;
      }
      case "Escape": {
        if (menu.key !== null) {
          this.model.dismissSlash(menu.key);
        }
        return true;
      }
      default: {
        return false;
      }
    }
  }

  /** Handles editor shortcuts; returns `true` when the key was consumed. */
  handleKeyDown(event: RichTextInputKeyEvent, menu: RichTextSlashMenuState): boolean {
    if (menu.open && this.#handleSlashKey(event, menu)) {
      return true;
    }
    if (event.key === "Escape" && this.getState().linkDraft !== null) {
      this.closeLinkEditor();
      return true;
    }
    const apple = PlatformDetectorController.isApplePlatform();
    // Every shortcut works, even when the visible toolbar omits its button.
    for (const action of richTextToolbarActions) {
      if (
        action.shortcut !== undefined &&
        !RichTextEditorController.#SURFACE_SHORTCUTS.has(action.id) &&
        RichTextEditorController.matchesShortcut(event, action.shortcut, apple)
      ) {
        this.runAction(action.id);
        return true;
      }
    }
    return this.#handleStructuralKey(event, apple);
  }

  #handleStructuralKey(event: RichTextInputKeyEvent, apple: boolean): boolean {
    const state = this.engine.getState();
    if (state.disabled || state.readOnly) {
      return false;
    }
    if (
      RichTextEditorController.matchesShortcut(event, "Mod+Enter", apple) &&
      state.formatting.blockType === "task"
    ) {
      const block = state.mode === "document" ? state.selection.focus.block : -1;
      return block >= 0 && this.engine.execute({ type: "toggleTask", block });
    }
    if (event.key !== "Tab" || event.metaKey || event.ctrlKey || event.altKey) {
      return false;
    }
    if (state.formatting.inCodeBlock) {
      if (event.shiftKey) {
        return false;
      }
      return this.engine.execute({ type: "insertText", text: "  " });
    }
    if (event.shiftKey) {
      return state.formatting.canOutdent && this.engine.execute({ type: "outdent" });
    }
    return state.formatting.canIndent && this.engine.execute({ type: "indent" });
  }
}
