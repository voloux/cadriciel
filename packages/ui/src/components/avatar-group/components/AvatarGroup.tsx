import { useCallback, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive, useOutsidePress } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useAnchoredPanel } from "../../../hooks/use-anchored-panel/index.js";
import { AnchoredPanel, ComponentTokenOverrideResolver } from "../../../shared/index.js";
import { Avatar } from "../../avatar/index.js";
import { AvatarGroupController } from "../controllers/avatar_group_controller.js";
import { AvatarGroupStyleResolver } from "../styles/avatar_group_style_resolver.js";

import type { ReactElement } from "react";

import type { AvatarGroupProps } from "../types/avatar_group_props.js";
import type { AvatarGroupState } from "../types/avatar_group_state.js";

export function AvatarGroup(props: AvatarGroupProps): ReactElement {
  const { items, max = 4, size = "md", shape, ariaLabel, id, testId, style, ref } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const resolvedShape = shape ?? config.defaults.avatar.shape;
  const rtl = useVolouxContext().direction === "rtl";

  const [state, controller] = useMvcController<AvatarGroupState, AvatarGroupController>(
    () =>
      new AvatarGroupController({
        itemCount: items.length,
        max,
        size,
        shape: resolvedShape,
        reducedMotion,
        rtl,
      }),
    (activeController) => {
      activeController.syncOptions({
        itemCount: items.length,
        max,
        size,
        shape: resolvedShape,
        reducedMotion,
        rtl,
      });
    },
  );

  const containerRef = useRef<unknown>(null);
  const visibleItems = items.slice(0, state.safeMax);

  const closePopover = useCallback((): void => {
    controller.closePopover();
  }, [controller]);

  const togglePopover = useCallback((): void => {
    controller.togglePopover();
  }, [controller]);

  useOutsidePress(containerRef, closePopover, state.popoverOpen);

  const popoverPosition = useAnchoredPanel({
    anchorRef: containerRef,
    open: state.popoverOpen,
    align: "start",
    offset: tokens.spacing["2"] ?? 8,
    zIndex: config.layout.zIndex.popover,
  });

  const setMergedRef = useCallback(
    (node: unknown): void => {
      containerRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== undefined && ref !== null) {
        Object.assign(ref, { current: node });
      }
    },
    [ref],
  );

  const styles = useMemo(
    () => AvatarGroupStyleResolver.resolve({ tokens, config, scheme, state, style }),
    [tokens, config, scheme, state, style],
  );

  return (
    <Box
      ariaLabel={ariaLabel ?? `Avatar group (${String(items.length)} members)`}
      id={id}
      onKeyDown={(event) => {
        if (state.popoverOpen && event.key === "Escape") {
          event.preventDefault();
          closePopover();
        }
      }}
      ref={setMergedRef}
      role="group"
      style={styles.rootStyle}
      testId={testId}
    >
      {visibleItems.map((item, idx) => (
        <Box
          key={item.id}
          onPointerEnter={() => {
            controller.setHoveredIndex(idx);
          }}
          onPointerLeave={() => {
            controller.clearHoveredIndexIf(idx);
          }}
          style={AvatarGroupStyleResolver.resolveItemWrapperStyle({
            tokens,
            scheme,
            state,
            index: idx,
          })}
          testId={testId !== undefined ? `${testId}-item-${item.id}` : undefined}
        >
          <Avatar
            name={item.name}
            presence={item.presence}
            shape={state.resolvedShape}
            size={state.size}
            src={item.src}
          />
        </Box>
      ))}

      {state.overflowCount > 0 ? (
        <PressablePrimitive
          ariaExpanded={state.popoverOpen}
          ariaHasPopup="dialog"
          ariaLabel={`Show ${String(state.overflowCount)} more members`}
          onPress={togglePopover}
          style={styles.overflowButtonStyle}
          testId={testId !== undefined ? `${testId}-overflow` : undefined}
          type="button"
        >
          <TextPrimitive as="span" dir="ltr" style={styles.overflowTextStyle}>
            {`+${String(state.overflowCount)}`}
          </TextPrimitive>
        </PressablePrimitive>
      ) : null}

      {state.popoverOpen && state.overflowCount > 0 ? (
        <AnchoredPanel onRequestClose={closePopover} position={popoverPosition}>
          <SurfaceFrame
            ariaLabel={`Members (${String(items.length)})`}
            radius={ComponentTokenOverrideResolver.resolveRadius(
              tokens,
              "popoverRadius",
              tokens.radii.md,
            )}
            role="dialog"
            style={{
              ...styles.popoverStyle,
              maxHeight: popoverPosition.maxHeight,
              transformOrigin: popoverPosition.transformOrigin,
            }}
            testID={testId !== undefined ? `${testId}-popover` : undefined}
            tier="floating"
          >
            <TextPrimitive as="span" style={styles.popoverTitleStyle}>
              {`Members (${String(items.length)})`}
            </TextPrimitive>
            {items.map((item) => (
              <Box
                key={item.id}
                style={styles.memberRowStyle}
                testId={testId !== undefined ? `${testId}-member-${item.id}` : undefined}
              >
                <Avatar
                  ariaLabel={item.presence !== undefined ? `Status: ${item.presence}` : undefined}
                  decorative={item.presence === undefined}
                  name={item.name}
                  presence={item.presence}
                  shape={state.resolvedShape}
                  size="xs"
                  src={item.src}
                />
                <Box style={styles.memberInfoStyle}>
                  <TextPrimitive as="span" style={styles.memberNameStyle}>
                    {item.name}
                  </TextPrimitive>
                  {item.roleLabel !== undefined ? (
                    <TextPrimitive as="span" style={styles.memberRoleStyle}>
                      {item.roleLabel}
                    </TextPrimitive>
                  ) : null}
                </Box>
              </Box>
            ))}
          </SurfaceFrame>
        </AnchoredPanel>
      ) : null}
    </Box>
  );
}
