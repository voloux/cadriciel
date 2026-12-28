import { useRef } from "react";

import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxContext } from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { useActiveOptionScroll } from "../../../hooks/use-active-option-scroll/index.js";
import { useAnchoredPanel } from "../../../hooks/use-anchored-panel/index.js";
import { AnchoredPanel, ComponentTokenOverrideResolver, toIdPart } from "../../../shared/index.js";
import { RichTextEditorStyleResolver } from "../styles/rich_text_editor_style_resolver.js";

import type { ReactElement } from "react";

import type { RichTextSlashMenuProps } from "../types/rich_text_slash_menu_props.js";

/** The `/` command menu. The text surface keeps focus and drives it via `aria-activedescendant`. */
export function RichTextSlashMenu(props: RichTextSlashMenuProps): ReactElement {
  const { anchorRef, menu, menuId, reducedMotion, onSelect, onHighlight, testId } = props;
  const { config, tokens, activeTokens: schemeTokens } = useVolouxContext();
  const containerRef = useRef<unknown>(null);
  const activeItem = menu.items[menu.activeIndex];
  useActiveOptionScroll({
    containerRef,
    activeOptionId: activeItem === undefined ? undefined : toIdPart(`${menuId}-${activeItem.id}`),
  });
  const position = useAnchoredPanel({
    anchorRef,
    open: true,
    align: "start",
    offset: tokens.spacing["1.5"] ?? 6,
    maxHeight: 320,
    zIndex: config.layout.zIndex.dropdown,
  });
  return (
    <AnchoredPanel passive position={position}>
      <Box
        ariaLabel="Insert block"
        id={menuId}
        ref={containerRef}
        role="listbox"
        testId={testId === undefined ? undefined : `${testId}-slash-menu`}
      >
        <SurfaceFrame
          emphasis="soft"
          radius={ComponentTokenOverrideResolver.resolveRadius(
            tokens,
            "popoverRadius",
            tokens.radii.md,
          )}
          style={RichTextEditorStyleResolver.slashMenuFrameStyle(tokens, position, reducedMotion)}
          tabIndex={-1}
          tier="floating"
        >
          {menu.items.map((item, index) => {
            const highlighted = index === menu.activeIndex;
            return (
              <PressablePrimitive
                ariaSelected={highlighted}
                id={toIdPart(`${menuId}-${item.id}`)}
                key={item.id}
                onHoverIn={() => {
                  onHighlight(index);
                }}
                onPress={() => {
                  onSelect(item);
                }}
                role="option"
                style={RichTextEditorStyleResolver.slashItemStyle(
                  tokens,
                  schemeTokens,
                  highlighted,
                )}
                tabIndex={-1}
                testId={testId === undefined ? undefined : `${testId}-slash-${item.id}`}
                type="button"
              >
                <Box
                  ariaHidden
                  style={RichTextEditorStyleResolver.slashIconStyle(tokens, schemeTokens)}
                >
                  <Icon name={item.icon} size={TextScaleResolver.resolve(tokens, 15)} />
                </Box>
                <Box style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                  <TextPrimitive
                    as="span"
                    style={RichTextEditorStyleResolver.slashLabelStyle(
                      config,
                      tokens,
                      schemeTokens,
                    )}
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
    </AnchoredPanel>
  );
}
