import { useEffect } from "react";

import { useMvcController } from "@voloux/ui/core";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { useStaggerDelay } from "../../../hooks/use-stagger-delay/index.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { NotificationRowController } from "../controllers/notification_row_controller.js";
import { NotificationRowStyleResolver } from "../styles/notification_row_style_resolver.js";

import type { ReactElement } from "react";

import type { NotificationRowProps } from "../types/notification_row_props.js";
import type { NotificationRowState } from "../types/notification_row_state.js";

export function NotificationRow(props: NotificationRowProps): ReactElement {
  const { item, index, reducedMotion, testId, onSelect, onMarkRead, onArchive } = props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const tactile = useTactileFeedback();
  const staggerDelay = useStaggerDelay(index, {
    reducedMotion,
    durationScale: config.motion.durationScale,
  });

  const [state, controller] = useMvcController<NotificationRowState, NotificationRowController>(
    () => NotificationRowController.create(),
  );

  useEffect(() => {
    if (!state.archiving) {
      return undefined;
    }
    const timer = setTimeout(() => {
      controller.clearArchiving();
    }, NotificationRowController.ARCHIVING_MS);
    return (): void => {
      clearTimeout(timer);
    };
  }, [controller, state.archiving]);

  const canSwipeRead = !item.read && onMarkRead !== undefined;
  const canSwipeArchive = onArchive !== undefined;
  const swipeEnabled = canSwipeRead || canSwipeArchive;

  const swipe = useSwipeGesture({
    axis: "horizontal",
    enabled: swipeEnabled,
    allowPositive: canSwipeRead,
    allowNegative: canSwipeArchive,
    onSwipeCommit: (dir) => {
      controller.handleSwipeCommit(dir, item, { onMarkRead, onArchive });
    },
  });

  const isRevealingRead = swipe.direction === 1 && canSwipeRead && swipe.offsetPx !== 0;
  const isRevealingArchive = swipe.direction === -1 && canSwipeArchive && swipe.offsetPx !== 0;

  const styles = NotificationRowStyleResolver.instance.resolve({
    config,
    tokens,
    scheme,
    tone: item.tone ?? "brand",
    read: item.read,
    selectable: onSelect !== undefined,
    archiving: state.archiving,
    rowHovered: state.rowHovered,
    showRowActions: controller.shouldShowRowActions(),
    hoveredButton: state.hoveredButton,
    touchAction: swipe.touchAction,
    isSwiping: swipe.isSwiping,
    swipeOffsetPx: swipe.offsetPx,
    isRevealingRead,
    reducedMotion,
    staggerDelay,
  });

  return (
    <Box
      as="li"
      style={styles.listItemStyle}
      testId={testId !== undefined ? `${testId}-item-${item.id}` : undefined}
    >
      {isRevealingRead || isRevealingArchive ? (
        <Box ariaHidden style={styles.swipeBackdropStyle}>
          <Icon
            color={styles.swipeIconColor}
            name={isRevealingRead ? "check-lg" : "trash3"}
            size={TextScaleResolver.resolve(tokens, 15)}
          />
        </Box>
      ) : null}
      <Box
        onLostPointerCapture={swipeEnabled ? swipe.handlers.onLostPointerCapture : undefined}
        onPointerCancel={swipeEnabled ? swipe.handlers.onPointerCancel : undefined}
        onPointerDown={swipeEnabled ? swipe.handlers.onPointerDown : undefined}
        onPointerEnter={() => {
          controller.setRowHovered(true);
        }}
        onPointerLeave={() => {
          controller.setRowHovered(false);
        }}
        onPointerMove={swipeEnabled ? swipe.handlers.onPointerMove : undefined}
        onPointerUp={swipeEnabled ? swipe.handlers.onPointerUp : undefined}
        style={styles.rowSurfaceStyle}
        swipeDirections={swipe.swipeDirections}
      >
        <PressablePrimitive
          onPress={() => {
            controller.handleSelect(item, onSelect, tactile.trigger);
          }}
          style={styles.selectButtonStyle}
          testId={testId !== undefined ? `${testId}-select-${item.id}` : undefined}
          type="button"
        >
          <Box
            ariaHidden={item.read ? true : undefined}
            ariaLabel={item.read ? undefined : "Unread"}
            role={item.read ? undefined : "img"}
            style={styles.unreadDotStyle}
          />
          <Box style={styles.textColumnStyle}>
            <TextPrimitive as="span" style={styles.titleTextStyle}>
              {item.title}
            </TextPrimitive>
            {item.description !== undefined && item.description.length > 0 ? (
              <TextPrimitive as="span" style={styles.descriptionTextStyle}>
                {item.description}
              </TextPrimitive>
            ) : null}
            <TextPrimitive as="span" style={styles.timestampTextStyle}>
              {item.timestamp}
            </TextPrimitive>
          </Box>
        </PressablePrimitive>

        <Box style={styles.actionsRowStyle}>
          {!item.read && onMarkRead !== undefined ? (
            <PressablePrimitive
              ariaLabel={`Mark ${item.title} as read`}
              onBlur={() => {
                controller.setActionFocused(false);
              }}
              onFocus={() => {
                controller.setActionFocused(true);
              }}
              onHoverIn={() => {
                controller.setHoveredButton("read");
              }}
              onHoverOut={() => {
                controller.setHoveredButton(null);
              }}
              onPress={() => {
                controller.handleMarkRead(item.id, onMarkRead, tactile.trigger);
              }}
              style={styles.readActionButtonStyle}
              testId={testId !== undefined ? `${testId}-mark-read-${item.id}` : undefined}
              type="button"
            >
              <Icon color={styles.actionIconColor} name="check-lg" size="xs" />
            </PressablePrimitive>
          ) : null}

          {onArchive !== undefined ? (
            <PressablePrimitive
              ariaLabel={`Archive ${item.title}`}
              onBlur={() => {
                controller.setActionFocused(false);
              }}
              onFocus={() => {
                controller.setActionFocused(true);
              }}
              onHoverIn={() => {
                controller.setHoveredButton("archive");
              }}
              onHoverOut={() => {
                controller.setHoveredButton(null);
              }}
              onPress={() => {
                controller.handleArchive(item.id, onArchive, tactile.trigger);
              }}
              style={styles.archiveActionButtonStyle}
              testId={testId !== undefined ? `${testId}-archive-${item.id}` : undefined}
              type="button"
            >
              <Icon color={styles.actionIconColor} name="trash3" size="xs" />
            </PressablePrimitive>
          ) : null}
        </Box>
      </Box>
    </Box>
  );
}
