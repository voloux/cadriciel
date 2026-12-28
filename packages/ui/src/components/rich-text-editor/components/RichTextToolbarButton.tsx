import { Icon, PressablePrimitive } from "@voloux/ui/primitives";
import { useVolouxTokens, useColorScheme } from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { RichTextEditorController } from "../controllers/rich_text_editor_controller.js";
import { RichTextEditorStyleResolver } from "../styles/rich_text_editor_style_resolver.js";

import type { ReactElement } from "react";

import type { RichTextToolbarButtonProps } from "../types/rich_text_toolbar_button_props.js";

export function RichTextToolbarButton(props: RichTextToolbarButtonProps): ReactElement {
  const {
    action,
    active,
    enabled,
    faded,
    hovered,
    pressed,
    reducedMotion,
    onHoverChange,
    onPressChange,
  } = props;
  const tokens = useVolouxTokens();
  const schemeTokens = tokens[useColorScheme()];
  const toggles = RichTextEditorController.isToggleAction(action.id);
  return (
    <PressablePrimitive
      ariaDisabled={enabled ? undefined : true}
      ariaLabel={props.label}
      ariaPressed={toggles ? active : undefined}
      onFocus={props.onFocus}
      onHoverIn={() => {
        onHoverChange(true);
      }}
      onHoverOut={() => {
        onHoverChange(false);
      }}
      onPress={props.onPress}
      onPressIn={() => {
        onPressChange(true);
      }}
      onPressOut={() => {
        onPressChange(false);
      }}
      ref={props.buttonRef}
      style={RichTextEditorStyleResolver.toolbarButtonStyle({
        active,
        enabled,
        faded,
        hovered,
        pressed,
        reducedMotion,
        tokens,
        schemeTokens,
      })}
      tabIndex={props.focusable ? 0 : -1}
      testId={props.testId}
      type="button"
    >
      <Icon name={action.icon} size={TextScaleResolver.resolve(tokens, 15)} />
    </PressablePrimitive>
  );
}
