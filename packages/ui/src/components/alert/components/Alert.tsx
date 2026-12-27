import { useCallback, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { ColorSpaceController, TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import {
  BoxStyleResolver,
  ButtonRadiusResolver,
  FirstLineStyleResolver,
  FoldStyleResolver,
  FontWeightStyleResolver,
  IconSlot,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { AlertController } from "../controllers/alert_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AlertProps } from "../types/alert_props.js";
import type { AlertState } from "../types/alert_state.js";

export function Alert(props: AlertProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const { activeTokens: pageTokens } = useVolouxContext();
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [state, controller] = useMvcController<AlertState, AlertController>(
    () => new AlertController(props.defaultDetailsOpen === true),
  );

  const { detailsOpen, dismissed, dismissHovered, dismissFocused, detailsFocused } = state;

  const detailsCollapsible = useCollapsible({ open: detailsOpen });
  const dismissCollapsible = useCollapsible({ open: !dismissed });
  const rootRef = useRef<unknown>(null);
  useFocusRecovery(rootRef);

  const tone = props.tone ?? "info";
  const emphasis = props.emphasis ?? "soft";
  const { activeTokens: contentTokens } = useSurfaceContent({ tier: "raised", emphasis, tone });
  // The ink of a solid alert is part of the ramp that also fills it.
  const schemeTokens = emphasis === "solid" ? pageTokens : contentTokens;
  // Only errors interrupt the screen reader; warnings are announced politely like other tones.
  const resolvedRole = AlertController.resolveRole(tone, props.role);
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const ramp = schemeTokens.ramps[tone];
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );
  const { onDismiss } = props;

  const handleToggleDetails = useCallback((): void => {
    controller.toggleDetails();
  }, [controller]);

  const handleDismiss = useCallback((): void => {
    controller.dismiss();
    if (onDismiss !== undefined) {
      onDismiss();
    }
  }, [controller, onDismiss]);

  const box = useMemo(() => BoxStyleResolver.split(props.style), [props.style]);
  const frameStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["2"] ?? 8,
      padding: tokens.spacing["4"] ?? 16,
      width: "100%",
      boxSizing: "border-box",
    };
    return { ...base, ...box.surface };
  }, [tokens.spacing, box]);

  if (!dismissCollapsible.isMounted) {
    return null;
  }

  const titleLineHeight = tokens.typography.sm.lineHeight;
  const iconSize = TextScaleResolver.resolve(tokens, 18);
  const dismissSize = TextScaleResolver.resolveRoom(tokens, 28);
  const { marginBlock: actionOffset } = FirstLineStyleResolver.resolveInFrame(
    titleLineHeight,
    tokens.controlHeights.sm,
  );

  let dismissBg = "transparent";
  if (dismissHovered || dismissFocused) {
    dismissBg =
      emphasis === "solid"
        ? ColorSpaceController.formatWithAlpha(
            ColorSpaceController.parseToOklch(ramp.onSolid),
            0.16,
          )
        : TonalFillResolver.resolve(schemeTokens, "medium", tone);
  }

  return (
    <Box
      ref={rootRef}
      style={{
        display: "grid",
        gridTemplateRows: dismissCollapsible.isExpanded ? "1fr" : "0fr",
        transition: dismissCollapsible.containerStyle.transition,
        ...FoldStyleResolver.resolveOuter(dismissCollapsible.isExpanded, box.outer),
      }}
    >
      <Box style={FoldStyleResolver.resolveInner(dismissCollapsible.isSettled)}>
        <Box ariaLabel={props.ariaLabel} id={props.id} role={resolvedRole} testId={props.testId}>
          <SurfaceFrame
            as="div"
            emphasis={emphasis}
            radius={tokens.radii.md}
            style={{
              animation: !isMotionReduced
                ? "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                : undefined,
              ...frameStyle,
              // The surface fades itself. Below a box that fades, glass would lose its blur.
              ...(dismissCollapsible.isExpanded ? undefined : { opacity: 0 }),
            }}
            tier="raised"
            tone={tone}
          >
            <Box
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "flex-start",
                gap: tokens.spacing["3"] ?? 12,
              }}
            >
              <Box
                ariaHidden
                style={{
                  display: "inline-flex",
                  flexShrink: 0,
                  ...FirstLineStyleResolver.resolveInFrame(titleLineHeight, iconSize),
                  color: emphasis === "solid" ? ramp.onSolid : ramp.step11,
                }}
              >
                {props.icon !== undefined ? (
                  <IconSlot icon={props.icon} size={iconSize} />
                ) : (
                  <Icon name={AlertController.resolveAlertIcon(tone)} size={iconSize} />
                )}
              </Box>
              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  // Without room beside the text, the action moves below it.
                  flexWrap: "wrap",
                  alignItems: "flex-start",
                  flex: 1,
                  minWidth: 0,
                  columnGap: tokens.spacing["3"] ?? 12,
                  rowGap:
                    props.action === undefined
                      ? undefined
                      : Math.max(0, (tokens.spacing["2"] ?? 8) - actionOffset),
                }}
              >
                <Box
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: tokens.spacing["1"] ?? 4,
                    flexGrow: 1,
                    flexShrink: 1,
                    flexBasis: TextScaleResolver.resolveRoom(tokens, 160),
                    minWidth: 0,
                  }}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.sm.fontSize,
                      lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                      fontWeight: FontWeightStyleResolver.resolve(
                        config.typography.weights.semibold,
                      ),
                      color: emphasis === "solid" ? ramp.onSolid : schemeTokens.foreground,
                    }}
                  >
                    {props.title}
                  </TextPrimitive>
                  {props.description !== undefined && props.description.length > 0 ? (
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily:
                          config.typography.fontFamily[config.typography.roles.ui].join(", "),
                        fontSize: tokens.typography.sm.fontSize,
                        lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                        color: emphasis === "solid" ? ramp.onSolid : schemeTokens.foregroundMuted,
                        opacity: emphasis === "solid" ? 0.88 : undefined,
                      }}
                    >
                      {props.description}
                    </TextPrimitive>
                  ) : null}
                </Box>
                {props.action !== undefined ? (
                  <Box
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      // Puts an action of any height up to a small button on the title's line.
                      minHeight: tokens.controlHeights.sm,
                      marginBlock: actionOffset,
                    }}
                  >
                    {props.action}
                  </Box>
                ) : null}
              </Box>
              {props.dismissible === true ? (
                <PressablePrimitive
                  ariaLabel={`Dismiss ${props.title}`}
                  onBlur={() => {
                    controller.handleDismissBlur();
                  }}
                  onFocus={() => {
                    controller.handleDismissFocus(focusModality.shouldShowFocusRing());
                  }}
                  onHoverIn={() => {
                    controller.handleDismissHoverIn();
                  }}
                  onHoverOut={() => {
                    controller.handleDismissHoverOut();
                  }}
                  onPress={handleDismiss}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    width: dismissSize,
                    height: dismissSize,
                    ...FirstLineStyleResolver.resolveInFrame(titleLineHeight, dismissSize),
                    padding: 0,
                    borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                    borderWidth: 0,
                    outlineStyle: "none",
                    backgroundColor: dismissBg,
                    boxShadow: dismissFocused ? focusRingShadow : undefined,
                    color: emphasis === "solid" ? ramp.onSolid : schemeTokens.foregroundMuted,
                    transition: !isMotionReduced
                      ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                      : undefined,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-dismiss` : undefined}
                  type="button"
                >
                  <Icon name="x-lg" size="md" />
                </PressablePrimitive>
              ) : null}
            </Box>

            {props.details !== undefined ? (
              <Box
                style={{
                  display: "flex",
                  flexDirection: "column",
                  paddingInlineStart: iconSize + (tokens.spacing["3"] ?? 12),
                }}
              >
                <PressablePrimitive
                  ariaExpanded={detailsOpen}
                  expandHitTarget
                  onBlur={() => {
                    controller.handleDetailsBlur();
                  }}
                  onFocus={() => {
                    controller.handleDetailsFocus(focusModality.shouldShowFocusRing());
                  }}
                  onPress={handleToggleDetails}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: tokens.spacing["1.5"] ?? 6,
                    alignSelf: "flex-start",
                    paddingInline: tokens.spacing["1"] ?? 4,
                    paddingBlock: tokens.spacing["0.5"] ?? 2,
                    marginInlineStart: -(tokens.spacing["1"] ?? 4),
                    borderRadius: tokens.radii.xs,
                    borderWidth: 0,
                    outlineStyle: "none",
                    backgroundColor: "transparent",
                    boxShadow: detailsFocused ? focusRingShadow : undefined,
                    color: emphasis === "solid" ? ramp.onSolid : ramp.step11,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-details-toggle` : undefined}
                  type="button"
                >
                  <Box
                    ariaHidden
                    as="span"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transform: detailsOpen ? "rotate(180deg)" : "rotate(0deg)",
                      transition: !isMotionReduced
                        ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                        : undefined,
                    }}
                  >
                    <Icon name="chevron-down" size="sm" />
                  </Box>
                  <TextPrimitive as="span">
                    {props.detailsLabel ?? (detailsOpen ? "Hide details" : "Show details")}
                  </TextPrimitive>
                </PressablePrimitive>
                <Box
                  style={{
                    display: "grid",
                    gridTemplateRows: detailsCollapsible.isExpanded ? "1fr" : "0fr",
                    opacity: detailsCollapsible.isExpanded ? 1 : 0,
                    transition: detailsCollapsible.containerStyle.transition,
                  }}
                >
                  <Box style={FoldStyleResolver.resolveInner(detailsCollapsible.isSettled)}>
                    {detailsCollapsible.isMounted ? (
                      <Box
                        style={{
                          paddingTop: tokens.spacing["2"] ?? 8,
                          fontSize: tokens.typography.xs.fontSize,
                          lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                          color: emphasis === "solid" ? ramp.onSolid : schemeTokens.foregroundMuted,
                        }}
                        testId={props.testId !== undefined ? `${props.testId}-details` : undefined}
                      >
                        {props.details}
                      </Box>
                    ) : null}
                  </Box>
                </Box>
              </Box>
            ) : null}
          </SurfaceFrame>
        </Box>
      </Box>
    </Box>
  );
}
