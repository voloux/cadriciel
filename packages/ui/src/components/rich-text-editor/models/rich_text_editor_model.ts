import { BaseModel } from "@voloux/ui/core";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { RichTextEditorState } from "../types/rich_text_editor_state.js";
import type { RichTextLinkDraft } from "../types/rich_text_link_draft.js";

/** UI chrome state for the rich text editor (the document itself lives in the engine). */
export class RichTextEditorModel extends BaseModel<RichTextEditorState> {
  constructor() {
    super({
      focused: false,
      disabled: false,
      readOnly: false,
      invalid: false,
      activeSlashIndex: 0,
      slashIndexQuery: null,
      dismissedSlashKey: null,
      linkDraft: null,
      hoveredControl: null,
      pressedControl: null,
      toolbarFocusIndex: 0,
    });
  }

  syncFlags(disabled: boolean, readOnly: boolean, invalid: boolean): void {
    this.syncStateSilent((prev) =>
      prev.disabled === disabled && prev.readOnly === readOnly && prev.invalid === invalid
        ? prev
        : { ...prev, disabled, readOnly, invalid },
    );
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => (prev.focused === focused ? prev : { ...prev, focused }));
  }

  setActiveSlashIndex(index: number, query: string): void {
    this.updateState((prev) =>
      prev.activeSlashIndex === index && prev.slashIndexQuery === query
        ? prev
        : { ...prev, activeSlashIndex: index, slashIndexQuery: query },
    );
  }

  dismissSlash(key: string): void {
    this.updateState((prev) => ({ ...prev, dismissedSlashKey: key, slashIndexQuery: null }));
  }

  setLinkDraft(linkDraft: RichTextLinkDraft | null): void {
    this.updateState((prev) => ({ ...prev, linkDraft }));
  }

  setHoveredControl(id: string | null): void {
    this.updateState((prev) => ({
      ...prev,
      hoveredControl: id,
      pressedControl: id === null ? null : prev.pressedControl,
    }));
  }

  setPressedControl(id: string | null): void {
    this.updateState((prev) => ({ ...prev, pressedControl: id }));
  }

  setToolbarFocusIndex(index: number): void {
    this.updateState((prev) =>
      prev.toolbarFocusIndex === index ? prev : { ...prev, toolbarFocusIndex: index },
    );
  }

  deriveSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.focused) {
      return "focus";
    }
    if (state.invalid) {
      return "invalid";
    }
    return "rest";
  }
}
