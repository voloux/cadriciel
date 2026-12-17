import { useCallback, useEffect, useRef } from "react";

import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { RichTextEditorController } from "../controllers/rich_text_editor_controller.js";
import { RichTextEditorStyleResolver } from "../styles/rich_text_editor_style_resolver.js";

import type { ReactElement } from "react";

import type { TextInputKeyEvent } from "@voloux/ui/primitives";

import type { RichTextLinkPanelProps } from "../types/rich_text_link_panel_props.js";

/**
 * Link chrome under the toolbar: a preview (Open, Edit, Remove) while the caret sits in a link, and
 * an editor (URL, optional text, Apply) after the link button or Mod+K.
 */
export function RichTextLinkPanel(props: RichTextLinkPanelProps): ReactElement | null {
  const {
    draft,
    activeHref,
    editable,
    onEdit,
    onChangeHref,
    onChangeText,
    onApply,
    onRemove,
    onCancel,
    testId,
  } = props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const schemeTokens = tokens[useColorScheme()];
  const hrefInput = useRef<unknown>(null);
  const textInput = useRef<unknown>(null);
  const isEditing = draft !== null;
  const needsText = draft?.needsText === true;

  useEffect(() => {
    if (isEditing) {
      RichTextEditorController.focusNode(needsText ? textInput.current : hrefInput.current);
    }
  }, [isEditing, needsText]);

  const handleKeyDown = useCallback(
    (event: TextInputKeyEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    },
    [onCancel],
  );

  const secondaryButton = RichTextEditorStyleResolver.panelButtonStyle(
    config,
    tokens,
    schemeTokens,
    false,
  );
  const testIdFor = (suffix: string): string | undefined =>
    testId === undefined ? undefined : `${testId}-link-${suffix}`;

  if (draft === null) {
    if (activeHref === undefined) {
      return null;
    }
    return (
      <Box
        ariaLabel="Link"
        onMouseDown={RichTextEditorController.preventDefault}
        role="group"
        style={RichTextEditorStyleResolver.panelStyle(schemeTokens)}
        testId={testIdFor("preview")}
      >
        <Icon name="link-45deg" size={14} />
        <TextPrimitive
          as="span"
          style={RichTextEditorStyleResolver.linkHrefStyle(tokens, schemeTokens)}
        >
          {activeHref}
        </TextPrimitive>
        <PressablePrimitive
          ariaLabel="Open link in a new tab"
          href={activeHref}
          rel="noopener noreferrer"
          style={secondaryButton}
          target="_blank"
          testId={testIdFor("open")}
        >
          <Icon name="box-arrow-up-right" size={12} />
          <TextPrimitive as="span">Open</TextPrimitive>
        </PressablePrimitive>
        {editable ? (
          <PressablePrimitive
            onPress={onEdit}
            style={secondaryButton}
            testId={testIdFor("edit")}
            type="button"
          >
            <TextPrimitive as="span">Edit</TextPrimitive>
          </PressablePrimitive>
        ) : null}
        {editable ? (
          <PressablePrimitive
            onPress={onRemove}
            style={secondaryButton}
            testId={testIdFor("remove")}
            type="button"
          >
            <TextPrimitive as="span">Remove</TextPrimitive>
          </PressablePrimitive>
        ) : null}
      </Box>
    );
  }

  const valid = RichTextEditorController.isValidLinkInput(draft.href);
  const submit = (): void => {
    onApply();
  };
  return (
    <Box
      ariaLabel={draft.editing ? "Edit link" : "Insert link"}
      role="group"
      style={RichTextEditorStyleResolver.panelStyle(schemeTokens)}
      testId={testIdFor("editor")}
    >
      {draft.needsText ? (
        <TextInputPrimitive
          ariaLabel="Link text"
          onChangeText={onChangeText}
          onKeyDown={handleKeyDown}
          onSubmit={submit}
          placeholder="Text to display"
          ref={textInput}
          style={RichTextEditorStyleResolver.panelInputStyle(config, tokens, schemeTokens, false)}
          testId={testIdFor("text")}
          value={draft.text}
        />
      ) : null}
      <TextInputPrimitive
        ariaInvalid={!valid}
        ariaLabel="Link URL"
        inputMode="url"
        inputType="url"
        onChangeText={onChangeHref}
        onKeyDown={handleKeyDown}
        onSubmit={submit}
        placeholder="Paste or type a link"
        ref={hrefInput}
        style={RichTextEditorStyleResolver.panelInputStyle(config, tokens, schemeTokens, !valid)}
        testId={testIdFor("url")}
        value={draft.href}
      />
      <PressablePrimitive
        ariaDisabled={valid ? undefined : true}
        onPress={submit}
        style={RichTextEditorStyleResolver.panelButtonStyle(config, tokens, schemeTokens, true)}
        testId={testIdFor("apply")}
        type="button"
      >
        <TextPrimitive as="span">Apply</TextPrimitive>
      </PressablePrimitive>
      {draft.editing ? (
        <PressablePrimitive
          onPress={onRemove}
          style={secondaryButton}
          testId={testIdFor("remove")}
          type="button"
        >
          <TextPrimitive as="span">Remove</TextPrimitive>
        </PressablePrimitive>
      ) : null}
      <PressablePrimitive
        onPress={onCancel}
        style={secondaryButton}
        testId={testIdFor("cancel")}
        type="button"
      >
        <TextPrimitive as="span">Cancel</TextPrimitive>
      </PressablePrimitive>
    </Box>
  );
}
