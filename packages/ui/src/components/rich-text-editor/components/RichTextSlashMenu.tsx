import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxContext } from "@voloux/ui/surface";

import { ComponentTokenOverrideResolver } from "../../../shared/index.js";
import { RichTextEditorController } from "../controllers/rich_text_editor_controller.js";
import { RichTextEditorStyleResolver } from "../styles/rich_text_editor_style_resolver.js";

import type { ReactElement } from "react";

import type { RichTextSlashMenuProps } from "../types/rich_text_slash_menu_props.js";

/** The `/` command menu. The text surface keeps focus and drives it via `aria-activedescendant`. */
export function RichTextSlashMenu(props: RichTextSlashMenuProps): ReactElement {
  const { menu, menuId, reducedMotion, onSelect, onHighlight, testId } = props;
  const { config, tokens, activeTokens: schemeTokens, direction } = useVolouxContext();
  return (
    <Box
      ariaLabel="Insert block"
      id={menuId}
      onMouseDown={RichTextEditorController.preventDefault}
      role="listbox"
      style={RichTextEditorStyleResolver.slashMenuContainerStyle(config)}
      testId={testId === undefined ? undefined : `${testId}-slash-menu`}
    >
      <SurfaceFrame
        emphasis="soft"
        radius={ComponentTokenOverrideResolver.resolveRadius(
          tokens,
          "popoverRadius",
          tokens.radii.md,
        )}
        style={RichTextEditorStyleResolver.slashMenuFrameStyle(direction, reducedMotion)}
        tier="floating"
      >
        {menu.items.map((item, index) => {
          const highlighted = index === menu.activeIndex;
          return (
            <PressablePrimitive
              ariaSelected={highlighted}
              id={`${menuId}-${item.id}`}
              key={item.id}
              onHoverIn={() => {
                onHighlight(index);
              }}
              onPress={() => {
                onSelect(item);
              }}
              role="option"
              style={RichTextEditorStyleResolver.slashItemStyle(tokens, schemeTokens, highlighted)}
              tabIndex={-1}
              testId={testId === undefined ? undefined : `${testId}-slash-${item.id}`}
              type="button"
            >
              <Box
                ariaHidden
                style={RichTextEditorStyleResolver.slashIconStyle(tokens, schemeTokens)}
              >
                <Icon name={item.icon} size={15} />
              </Box>
              <Box style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                <TextPrimitive
                  as="span"
                  style={RichTextEditorStyleResolver.slashLabelStyle(config, tokens, schemeTokens)}
                >
                  {item.label}
                </TextPrimitive>
                <TextPrimitive
                  as="span"
                  style={RichTextEditorStyleResolver.slashDescriptionStyle(tokens, schemeTokens)}
                >
                  {item.description}
                </TextPrimitive>
              </Box>
            </PressablePrimitive>
          );
        })}
      </SurfaceFrame>
    </Box>
  );
}
