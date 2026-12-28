import { useCallback, useEffect, useRef } from "react";

import { useVolouxMessages } from "@voloux/ui/i18n";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { DomInteractionController, literalTextInput } from "../../../shared/index.js";
import { FormFieldContext } from "../../form-field/index.js";
import { TextField } from "../../text-field/index.js";
import { RichTextEditorController } from "../controllers/rich_text_editor_controller.js";
import { RichTextEditorStyleResolver } from "../styles/rich_text_editor_style_resolver.js";

import type { ReactElement } from "react";

import type { PrimitiveKeyEvent } from "@voloux/ui/primitives";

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
  const { messages } = useVolouxMessages();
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
    (event: PrimitiveKeyEvent): void => {
      DomInteractionController.keepEnter(event);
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
        style={RichTextEditorStyleResolver.panelStyle(tokens, schemeTokens)}
        testId={testIdFor("preview")}
      >
        <Icon name="link-45deg" size="sm" />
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
          <Icon name="box-arrow-up-right" size="xs" />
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
            <TextPrimitive as="span">{messages.remove}</TextPrimitive>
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
      onKeyDown={handleKeyDown}
      role="group"
      style={RichTextEditorStyleResolver.panelStyle(tokens, schemeTokens)}
      testId={testIdFor("editor")}
    >
      {/* A field around the editor is about its text, not about the link. */}
      <FormFieldContext value={undefined}>
        {draft.needsText ? (
          <TextField
            ariaLabel="Link text"
            onChange={onChangeText}
            onSubmit={submit}
            placeholder="Text to display"
            ref={textInput}
            size="sm"
            style={RichTextEditorStyleResolver.PANEL_FIELD_STYLE}
            testId={testIdFor("text")}
            value={draft.text}
          />
        ) : null}
        <TextField
          {...literalTextInput}
          ariaLabel="Link URL"
          enterKeyHint="done"
          inputMode="url"
          inputType="url"
          invalid={!valid}
          onChange={onChangeHref}
          onSubmit={submit}
          placeholder="Paste or type a link"
          ref={hrefInput}
          size="sm"
          style={RichTextEditorStyleResolver.PANEL_FIELD_STYLE}
          testId={testIdFor("url")}
          value={draft.href}
        />
      </FormFieldContext>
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
          <TextPrimitive as="span">{messages.remove}</TextPrimitive>
        </PressablePrimitive>
      ) : null}
      <PressablePrimitive
        onPress={onCancel}
        style={secondaryButton}
        testId={testIdFor("cancel")}
        type="button"
      >
        <TextPrimitive as="span">{messages.cancel}</TextPrimitive>
      </PressablePrimitive>
    </Box>
  );
}
