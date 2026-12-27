import { useCallback, useRef, useSyncExternalStore } from "react";

import { isBrowserShortcut } from "@voloux/ui/core";
import { Box } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxTokens } from "@voloux/ui/surface";

import { RichTextEditorController } from "../controllers/rich_text_editor_controller.js";
import { RichTextEditorStyleResolver } from "../styles/rich_text_editor_style_resolver.js";
import { RichTextToolbarButton } from "./RichTextToolbarButton.js";

import type { ReactElement } from "react";

import type { PrimitiveKeyEvent } from "@voloux/ui/primitives";

import type { RichTextToolbarProps } from "../types/rich_text_toolbar_props.js";

/**
 * The formatting toolbar: one roving tab stop (arrow keys, Home, and End move between buttons),
 * pressed states mirroring the caret's formatting, and mouse presses that never steal focus from
 * the text surface.
 */
export function RichTextToolbar(props: RichTextToolbarProps): ReactElement {
  const { actions, controller, engineState, uiState, reducedMotion, onAction, testId } = props;
  const tokens = useVolouxTokens();
  const schemeTokens = tokens[useColorScheme()];
  const apple = useSyncExternalStore(
    RichTextEditorController.subscribeToPlatform,
    RichTextEditorController.clientPlatformSnapshot,
    RichTextEditorController.serverPlatformSnapshot,
  );
  const buttonNodes = useRef<unknown[]>([]);
  const focusIndex = Math.max(0, Math.min(uiState.toolbarFocusIndex, actions.length - 1));

  const handleKeyDown = useCallback(
    (event: PrimitiveKeyEvent): void => {
      if (isBrowserShortcut(event)) {
        return;
      }
      const next = RichTextEditorController.nextToolbarIndex(event.key, focusIndex, actions.length);
      if (next === null) {
        return;
      }
      event.preventDefault();
      controller.setToolbarFocusIndex(next);
      RichTextEditorController.focusNode(buttonNodes.current[next]);
    },
    [actions.length, controller, focusIndex],
  );

  const children: ReactElement[] = [];
  let previousGroup = actions[0]?.group;
  for (const [index, action] of actions.entries()) {
    if (action.group !== previousGroup) {
      children.push(
        <Box
          ariaHidden
          key={`separator-${String(index)}`}
          style={RichTextEditorStyleResolver.toolbarSeparatorStyle(tokens, schemeTokens)}
        />,
      );
      previousGroup = action.group;
    }
    const controlId = `toolbar:${action.id}`;
    const label =
      action.shortcut === undefined
        ? action.label
        : `${action.label} (${RichTextEditorController.shortcutLabel(action.shortcut, apple)})`;
    const enabled = RichTextEditorController.isActionEnabled(action.id, engineState);
    children.push(
      <RichTextToolbarButton
        action={action}
        active={RichTextEditorController.isActionActive(action.id, engineState.formatting)}
        buttonRef={(node: unknown) => {
          buttonNodes.current[index] = node;
        }}
        enabled={enabled}
        faded={!enabled && !engineState.disabled}
        focusable={index === focusIndex}
        hovered={uiState.hoveredControl === controlId}
        key={action.id}
        label={label}
        onFocus={() => {
          controller.setToolbarFocusIndex(index);
        }}
        onHoverChange={(hovered) => {
          controller.setHoveredControl(hovered ? controlId : null);
        }}
        onPress={() => {
          onAction(action.id);
        }}
        onPressChange={(pressed) => {
          controller.setPressedControl(pressed ? controlId : null);
        }}
        pressed={uiState.pressedControl === controlId}
        reducedMotion={reducedMotion}
        testId={testId === undefined ? undefined : `${testId}-format-${action.id}`}
      />,
    );
  }

  return (
    <Box
      ariaLabel="Formatting"
      ariaOrientation="horizontal"
      onKeyDown={handleKeyDown}
      onMouseDown={RichTextEditorController.preventDefault}
      role="toolbar"
      style={RichTextEditorStyleResolver.toolbarStyle(tokens, schemeTokens)}
      testId={testId === undefined ? undefined : `${testId}-toolbar`}
    >
      {children}
    </Box>
  );
}
