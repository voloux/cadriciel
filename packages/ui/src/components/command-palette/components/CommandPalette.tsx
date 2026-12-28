import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { composeRefs, useMvcController } from "@voloux/ui/core";
import { formatMessage, useVolouxMessages } from "@voloux/ui/i18n";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  Icon,
  PlatformDetectorController,
  PortalPrimitive,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
  useKeyboardHeight,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useActiveOptionScroll } from "../../../hooks/use-active-option-scroll/index.js";
import { useBodyScrollLock } from "../../../hooks/use-body-scroll-lock/index.js";
import { useControlledOpen } from "../../../hooks/use-controlled-open/index.js";
import { useKeyboardShortcut } from "../../../hooks/use-keyboard-shortcut/index.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  ComponentTokenOverrideResolver,
  DomInteractionController,
  FieldPressController,
  IconSlot,
  PanelSizeStyleResolver,
  UiLabelStyleResolver,
  toIdPart,
  literalTextInput,
} from "../../../shared/index.js";
import { Highlight } from "../../highlight/index.js";
import { Kbd } from "../../kbd/index.js";
import { CommandPaletteController } from "../controllers/command_palette_controller.js";
import { CommandPaletteStyleResolver } from "../styles/command_palette_style_resolver.js";
import { StaggeredPaletteRow } from "./StaggeredPaletteRow.js";

import type { ReactElement } from "react";

import type { OpenChangeDetails } from "@voloux/ui/core";

import type { CommandPaletteItem } from "../types/command_palette_item.js";
import type { CommandPaletteProps } from "../types/command_palette_props.js";
import type { CommandPaletteState } from "../types/command_palette_state.js";

export function CommandPalette(props: CommandPaletteProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { reducedTransparency } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const keyboardHeight = useKeyboardHeight();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const isApplePlatform = useSyncExternalStore(
    CommandPaletteController.subscribePlatformNoop,
    PlatformDetectorController.isApplePlatform,
    CommandPaletteController.getServerApplePlatformSnapshot,
  );

  const { open: isOpen, setOpen } = useControlledOpen({
    componentName: "CommandPalette",
    open: props.open,
    defaultOpen: props.defaultOpen,
    onOpenChange: props.onOpenChange,
  });

  const handleShortcutToggle = useCallback((): void => {
    setOpen(!isOpen, "trigger-press");
  }, [isOpen, setOpen]);

  useKeyboardShortcut({
    combo: "Mod+K",
    enabled: props.enableShortcut === true,
    allowInEditable: true,
    handler: handleShortcutToggle,
  });

  const prevOpenRef = useRef(isOpen);
  useEffect(() => {
    if (!prevOpenRef.current && isOpen) {
      tactile.trigger("impactLight");
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, tactile]);

  useBodyScrollLock(isOpen);

  const generatedId = useId();
  const rootId = props.id ?? `voloux-command-palette-${generatedId}`;
  const listboxId = `${rootId}-listbox`;
  const inputRef = useRef<unknown>(null);
  const panelRef = useRef<unknown>(null);

  const [asyncItems, setAsyncItems] = useState<readonly CommandPaletteItem[]>([]);
  const [asyncLoading, setAsyncLoading] = useState(false);
  const [asyncError, setAsyncError] = useState<string | null>(null);

  const mergedItems = useMemo((): readonly CommandPaletteItem[] => {
    if (asyncItems.length === 0) {
      return props.items;
    }
    const existingIds = new Set(props.items.map((item) => item.id));
    const additions = asyncItems.filter((item) => !existingIds.has(item.id));
    return additions.length > 0 ? [...props.items, ...additions] : props.items;
  }, [props.items, asyncItems]);

  const modelOptions = { open: isOpen, items: mergedItems, recentIds: props.recentIds };

  const [state, controller] = useMvcController<CommandPaletteState, CommandPaletteController>(
    () => new CommandPaletteController(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );

  const { onAsyncSearch, asyncDebounceMs = 150 } = props;
  const currentQuery = state.query;
  useEffect(() => {
    if (!isOpen || onAsyncSearch === undefined) {
      return undefined;
    }
    const trimmed = currentQuery.trim();
    const abortController = new AbortController();
    const timer = setTimeout(
      () => {
        setAsyncLoading(true);
        setAsyncError(null);
        const run = async (): Promise<void> => {
          try {
            const results = await onAsyncSearch(trimmed, abortController.signal);
            if (!abortController.signal.aborted) {
              setAsyncItems(results);
              setAsyncLoading(false);
            }
          } catch (error: unknown) {
            if (!abortController.signal.aborted) {
              setAsyncError(error instanceof Error ? error.message : messages.noResults);
              setAsyncLoading(false);
            }
          }
        };
        void run();
      },
      Math.max(0, asyncDebounceMs),
    );
    return (): void => {
      clearTimeout(timer);
      abortController.abort();
    };
  }, [asyncDebounceMs, currentQuery, isOpen, messages.noResults, onAsyncSearch]);

  const presence = usePresence(isOpen, { exitDurationMs: 140, elementRef: panelRef });
  const isExiting = presence.phase === "exiting";

  const { onSelect } = props;
  const forwardOpenChange = useCallback(
    (nextOpen: boolean, details?: OpenChangeDetails): void => {
      const accepted = setOpen(nextOpen, details?.reason ?? "programmatic", details?.event);
      if (!accepted) {
        details?.cancel();
      }
    },
    [setOpen],
  );

  const activeOptionId = useMemo(
    () =>
      state.activeItemId !== undefined
        ? `${rootId}-item-${toIdPart(state.activeItemId)}`
        : undefined,
    [state.activeItemId, rootId],
  );

  useActiveOptionScroll({
    containerRef: inputRef,
    activeOptionId: isOpen ? activeOptionId : undefined,
  });

  const handleClose = useCallback((): void => {
    controller.close({
      onOpenChange: forwardOpenChange,
      onHaptic: tactile.trigger,
      reason: "close-button",
    });
  }, [controller, forwardOpenChange, tactile.trigger]);

  const handleEscapeClose = useCallback((): void => {
    controller.close({
      onOpenChange: forwardOpenChange,
      onHaptic: tactile.trigger,
      reason: "escape-key",
    });
  }, [controller, forwardOpenChange, tactile.trigger]);

  const swipe = useSwipeGesture({
    axis: "vertical",
    allowPositive: true,
    allowNegative: false,
    onSwipeCommit: () => {
      controller.close({
        onOpenChange: forwardOpenChange,
        onHaptic: tactile.trigger,
        reason: "swipe-dismiss",
      });
    },
  });

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const weights = CommandPaletteStyleResolver.resolveFontWeights(config);

  const backdropBlurStyle = useMemo(
    () =>
      CommandPaletteStyleResolver.resolveBackdropStyle({
        config,
        schemeTokens,
        reducedTransparency,
      }),
    [config, schemeTokens, reducedTransparency],
  );

  const windowMargin = (tokens.spacing["4"] ?? 16) + keyboardHeight;
  const { frame: frameStyle, panel: panelStyle } = useMemo(
    () =>
      CommandPaletteStyleResolver.resolvePanelStyles({
        fontFamily,
        isMotionReduced,
        isExiting,
        bottom: windowMargin,
        style: props.style,
      }),
    [fontFamily, isMotionReduced, isExiting, props.style, windowMargin],
  );
  const hasGivenHeight = props.style?.height !== undefined || props.style?.maxHeight !== undefined;

  if (!presence.isMounted) {
    return null;
  }

  const scrimAnimation = CommandPaletteStyleResolver.resolveScrimAnimation(
    isMotionReduced,
    isExiting,
  );
  const pageAnimation = CommandPaletteStyleResolver.resolvePageAnimation(
    isMotionReduced,
    state.pageDirection,
  );

  const isSearching = state.query.trim().length > 0;
  // A search and a sub page list the recent commands in their groups, like the others.
  const listsRecent = !isSearching && state.pageStack.length === 0;

  const emptyMessage = (() => {
    if (props.emptyMessage !== undefined) {
      return props.emptyMessage;
    }
    if (isSearching) {
      return formatMessage(messages.noCommandsMatch, { query: state.query.trim() });
    }
    return "No matching commands";
  })();

  return (
    <PortalPrimitive
      disabled={props.portalDisabled}
      layer={config.layout.zIndex.modal}
      onRequestClose={isOpen ? handleClose : undefined}
      visible={presence.isMounted}
    >
      <Box
        dataAttributes={presence.dataAttributes}
        inert={presence.exitingProps.inert}
        style={{
          position: "fixed",
          inset: 0,
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "center",
          paddingTop: CommandPaletteStyleResolver.TOP,
          paddingBottom: windowMargin,
          paddingInline: tokens.spacing["4"] ?? 16,
          zIndex: config.layout.zIndex.modal,
          pointerEvents: presence.exitingProps.style?.pointerEvents,
          boxSizing: "border-box",
        }}
        testId={props.testId !== undefined ? `${props.testId}-overlay` : undefined}
      >
        <Box
          ariaHidden
          onClick={() => {
            controller.handleScrimClick({
              onOpenChange: forwardOpenChange,
              onHaptic: tactile.trigger,
            });
          }}
          onPointerDown={() => {
            controller.markScrimPointerDown();
          }}
          style={{ position: "fixed", inset: 0, ...backdropBlurStyle, animation: scrimAnimation }}
          testId={props.testId !== undefined ? `${props.testId}-scrim` : undefined}
        />

        <FocusScopePrimitive
          autoFocus
          onEscapeKeyDown={isOpen ? handleEscapeClose : undefined}
          restoreFocus
          style={{
            position: "relative",
            zIndex: 1,
            ...PanelSizeStyleResolver.FRAME,
            maxHeight: "100%",
            ...frameStyle,
          }}
          trapped={isOpen}
        >
          <Box
            ariaLabel={props.ariaLabel ?? "Command palette"}
            ariaModal
            dataAttributes={presence.dataAttributes}
            id={rootId}
            onClick={(event) => {
              controller.handlePanelClick();
              event.stopPropagation();
            }}
            onLostPointerCapture={swipe.handlers.onLostPointerCapture}
            onPointerCancel={swipe.handlers.onPointerCancel}
            onPointerDown={(event) => {
              controller.markPanelPointerDown();
              event.stopPropagation();
              swipe.handlers.onPointerDown(event);
            }}
            onPointerMove={swipe.handlers.onPointerMove}
            onPointerUp={swipe.handlers.onPointerUp}
            ref={composeRefs(props.ref, panelRef)}
            role="dialog"
            style={{
              ...PanelSizeStyleResolver.FRAME,
              touchAction: swipe.touchAction,
              transform:
                swipe.offsetPx !== 0 ? `translate3d(0, ${String(swipe.offsetPx)}px, 0)` : undefined,
              transition:
                swipe.isSwiping || isMotionReduced
                  ? "none"
                  : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
            swipeDirections={swipe.swipeDirections}
            testId={props.testId}
          >
            <SurfaceFrame
              emphasis="soft"
              radius={ComponentTokenOverrideResolver.resolveRadius(
                tokens,
                "modalRadius",
                tokens.radii.lg,
              )}
              ref={FieldPressController.observe}
              style={panelStyle}
              tier="floating"
              tone="neutral"
            >
              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  flexShrink: 0,
                  gap: tokens.spacing["2"] ?? 8,
                  paddingInline: tokens.spacing["3.5"] ?? 14,
                  paddingBlock: tokens.spacing["2.5"] ?? 10,
                  borderWidth: 0,
                  borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
                  borderStyle: "solid",
                  borderBottomColor: schemeTokens.borderSubtle,
                }}
              >
                <Icon color={schemeTokens.foregroundMuted} name="search" size="md" />

                {state.activeParent !== undefined ? (
                  <PressablePrimitive
                    ariaLabel={formatMessage(messages.backFrom, {
                      label: state.activeParent.label,
                    })}
                    onPress={() => {
                      controller.popPage({
                        inputNode: inputRef.current,
                        onHaptic: tactile.trigger,
                      });
                    }}
                    style={{
                      display: "inline-flex",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: tokens.spacing["1"] ?? 4,
                      paddingInline: tokens.spacing["2"] ?? 8,
                      paddingBlock: tokens.spacing["0.5"] ?? 2,
                      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                      borderWidth: 0,
                      backgroundColor: TonalFillResolver.resolve(schemeTokens),
                      color: schemeTokens.foreground,
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-back` : undefined}
                    type="button"
                  >
                    <Icon mirrorInRtl name="chevron-left" size="xs" />
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        fontWeight: weights.medium,
                      }}
                    >
                      {state.activeParent.label}
                    </TextPrimitive>
                  </PressablePrimitive>
                ) : null}

                <TextInputPrimitive
                  {...literalTextInput}
                  ariaActiveDescendant={activeOptionId}
                  ariaControls={listboxId}
                  ariaExpanded
                  ariaLabel={props.ariaLabel ?? "Search commands"}
                  enterKeyHint="enter"
                  onChangeText={(nextText) => {
                    controller.changeQuery(nextText);
                  }}
                  onKeyDown={(event) => {
                    controller.handleKeyDown(event, {
                      inputNode: inputRef.current,
                      onSelect,
                      onOpenChange: forwardOpenChange,
                      onHaptic: tactile.trigger,
                    });
                  }}
                  placeholder={props.placeholder ?? "Type a command or search..."}
                  ref={inputRef}
                  role="combobox"
                  style={{
                    flex: 1,
                    width: "100%",
                    minWidth: 0,
                    borderWidth: 0,
                    outline: "none",
                    backgroundColor: "transparent",
                    color: schemeTokens.foreground,
                    fontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                    lineHeight: `${tokens.typography.sm.lineHeight}px`,
                    paddingBlock: tokens.spacing["1"] ?? 4,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-input` : undefined}
                  value={state.query}
                />

                <PressablePrimitive
                  ariaLabel={messages.closeCommandPalette}
                  expandHitTarget
                  onHoverIn={() => {
                    controller.setCloseHovered(true);
                  }}
                  onHoverOut={() => {
                    controller.setCloseHovered(false);
                  }}
                  onPress={handleClose}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: TextScaleResolver.resolveRoom(tokens, 32),
                    height: TextScaleResolver.resolveRoom(tokens, 32),
                    flexShrink: 0,
                    padding: 0,
                    borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                    borderWidth: 0,
                    backgroundColor: state.closeHovered
                      ? TonalFillResolver.resolve(schemeTokens)
                      : "transparent",
                    color: state.closeHovered
                      ? schemeTokens.foreground
                      : schemeTokens.foregroundMuted,
                    transition: !isMotionReduced
                      ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                      : undefined,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-close` : undefined}
                  type="button"
                >
                  <Icon name="x-lg" size="sm" />
                </PressablePrimitive>
              </Box>

              <Box
                ariaLabel={messages.commandResults}
                id={listboxId}
                key={state.activeParent?.id ?? "root"}
                onMouseDown={DomInteractionController.keepFocus}
                role="listbox"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: tokens.spacing["0.5"] ?? 2,
                  padding: tokens.spacing["1.5"] ?? 6,
                  flexGrow: 1,
                  flexShrink: 1,
                  minHeight: 0,
                  maxHeight: hasGivenHeight ? undefined : 320,
                  overflowY: "auto",
                  animation: pageAnimation,
                }}
                tabIndex={-1}
                testId={props.testId !== undefined ? `${props.testId}-listbox` : undefined}
              >
                {asyncLoading ? (
                  <Box
                    ariaLive="polite"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      paddingBlock: tokens.spacing["2"] ?? 8,
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-loading` : undefined}
                  >
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        color: schemeTokens.foregroundMuted,
                      }}
                    >
                      {props.loadingMessage ?? messages.loadingMore}
                    </TextPrimitive>
                  </Box>
                ) : null}
                {asyncError !== null ? (
                  <Box
                    role="alert"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      paddingBlock: tokens.spacing["2"] ?? 8,
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-error` : undefined}
                  >
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        color: schemeTokens.ramps.danger.step11,
                      }}
                    >
                      {props.errorMessage ?? asyncError}
                    </TextPrimitive>
                  </Box>
                ) : null}
                {state.filteredItems.length === 0 ? (
                  <Box
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: tokens.spacing["2"] ?? 8,
                      paddingBlock: tokens.spacing["6"] ?? 24,
                      paddingInline: tokens.spacing["3"] ?? 12,
                      textAlign: "center",
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-empty` : undefined}
                  >
                    <Icon color={schemeTokens.foregroundMuted} name="search" size="lg" />
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.sm.fontSize,
                        color: schemeTokens.foregroundMuted,
                      }}
                    >
                      {emptyMessage}
                    </TextPrimitive>
                    {isSearching ? (
                      <PressablePrimitive
                        onPress={() => {
                          controller.clearSearch(inputRef.current);
                        }}
                        style={{
                          display: "inline-flex",
                          padding: 0,
                          borderWidth: 0,
                          backgroundColor: "transparent",
                        }}
                        testId={
                          props.testId !== undefined ? `${props.testId}-clear-search` : undefined
                        }
                        type="button"
                      >
                        <SurfaceFrame
                          as="span"
                          emphasis={config.defaults.button.emphasis}
                          radius={ButtonRadiusResolver.resolve(tokens, "sm")}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            paddingInline: tokens.spacing["3"] ?? 12,
                            paddingBlock: tokens.spacing["1.5"] ?? 6,
                          }}
                          tier="base"
                          tone="neutral"
                        >
                          <TextPrimitive
                            as="span"
                            style={{
                              fontFamily,
                              fontSize: tokens.typography.xs.fontSize,
                              fontWeight: weights.medium,
                              ...UiLabelStyleResolver.resolveButton(config),
                            }}
                          >
                            {messages.clearSearch}
                          </TextPrimitive>
                        </SurfaceFrame>
                      </PressablePrimitive>
                    ) : null}
                  </Box>
                ) : (
                  state.filteredItems.map((entry, itemIndex) => {
                    const { item } = entry;
                    const isActive = itemIndex === state.clampedActiveIndex;
                    const isRecent = listsRecent && state.recentSet.has(item.id);
                    const hasSubpage = item.children !== undefined && item.children.length > 0;
                    const previousEntry =
                      itemIndex > 0 ? state.filteredItems[itemIndex - 1] : undefined;
                    const followsRecent =
                      listsRecent &&
                      previousEntry !== undefined &&
                      state.recentSet.has(previousEntry.item.id);
                    // Recent rows are lifted out of their group and tagged "Recent", so the group's
                    // header stays with the rows that remain in it.
                    const showGroupHeader =
                      !isRecent &&
                      item.group !== undefined &&
                      item.group.length > 0 &&
                      (followsRecent || item.group !== previousEntry?.item.group);
                    const shortcutKeys =
                      item.shortcut !== undefined
                        ? CommandPaletteController.parseShortcutKeys(item.shortcut, isApplePlatform)
                        : [];

                    return (
                      <Fragment key={item.id}>
                        {showGroupHeader ? (
                          <Box
                            role="presentation"
                            style={{
                              paddingInline: tokens.spacing["2.5"] ?? 10,
                              paddingTop:
                                itemIndex > 0
                                  ? (tokens.spacing["2"] ?? 8)
                                  : (tokens.spacing["1"] ?? 4),
                              paddingBottom: tokens.spacing["0.5"] ?? 2,
                            }}
                            testId={
                              props.testId !== undefined
                                ? `${props.testId}-group-${item.group}`
                                : undefined
                            }
                          >
                            <TextPrimitive
                              as="span"
                              style={{
                                fontFamily,
                                fontSize: tokens.typography.xs.fontSize,
                                fontWeight: weights.semibold,
                                color: schemeTokens.foregroundMuted,
                                ...UiLabelStyleResolver.resolveOverline(config),
                              }}
                            >
                              {item.group}
                            </TextPrimitive>
                          </Box>
                        ) : null}
                        <StaggeredPaletteRow
                          durationScale={config.motion.durationScale}
                          index={itemIndex}
                          reducedMotion={isMotionReduced}
                        >
                          <PressablePrimitive
                            ariaLabel={item.label}
                            ariaSelected={isActive}
                            disabled={item.disabled === true}
                            id={`${rootId}-item-${toIdPart(item.id)}`}
                            onHoverIn={() => {
                              if (item.disabled !== true) {
                                controller.setActiveIndex(itemIndex);
                              }
                            }}
                            onPress={() => {
                              controller.activateItem(item, {
                                inputNode: inputRef.current,
                                onSelect,
                                onOpenChange: forwardOpenChange,
                                onHaptic: tactile.trigger,
                              });
                            }}
                            role="option"
                            style={{
                              display: "flex",
                              flexDirection: "row",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: tokens.spacing["2.5"] ?? 10,
                              width: "100%",
                              paddingInline: tokens.spacing["2.5"] ?? 10,
                              paddingBlock: tokens.spacing["2"] ?? 8,
                              borderRadius: ComponentTokenOverrideResolver.resolveRowRadius(
                                tokens,
                                "modalRadius",
                                tokens.radii.lg,
                                tokens.spacing["1.5"] ?? 6,
                              ),
                              borderWidth: 0,
                              backgroundColor: isActive
                                ? TonalFillResolver.resolve(schemeTokens, "subtle", "brand")
                                : "transparent",
                              color: schemeTokens.foreground,
                              opacity:
                                item.disabled === true ? config.interaction.disabledOpacity : 1,
                              textAlign: "start",
                              transition: !isMotionReduced
                                ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                                : undefined,
                            }}
                            tabIndex={-1}
                            testId={
                              props.testId !== undefined
                                ? `${props.testId}-item-${item.id}`
                                : undefined
                            }
                            type="button"
                          >
                            <TextPrimitive
                              as="span"
                              style={{
                                display: "flex",
                                flexDirection: "row",
                                alignItems: "center",
                                gap: tokens.spacing["2.5"] ?? 10,
                                minWidth: 0,
                                flex: 1,
                              }}
                            >
                              {item.icon !== undefined ? (
                                <TextPrimitive
                                  as="span"
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    flexShrink: 0,
                                  }}
                                >
                                  <IconSlot icon={item.icon} size="md" />
                                </TextPrimitive>
                              ) : null}
                              <TextPrimitive
                                as="span"
                                style={{
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: tokens.spacing["0.5"] ?? 2,
                                  minWidth: 0,
                                }}
                              >
                                {isSearching && entry.labelQueries.length > 0 ? (
                                  <Highlight
                                    queries={entry.labelQueries}
                                    style={{
                                      fontFamily,
                                      fontSize: tokens.typography.sm.fontSize,
                                      fontWeight: weights.medium,
                                      color: schemeTokens.foreground,
                                    }}
                                    testId={
                                      props.testId !== undefined
                                        ? `${props.testId}-highlight-label-${item.id}`
                                        : undefined
                                    }
                                    text={item.label}
                                    tone="brand"
                                  />
                                ) : (
                                  <TextPrimitive
                                    as="span"
                                    style={{
                                      fontFamily,
                                      fontSize: tokens.typography.sm.fontSize,
                                      fontWeight: weights.medium,
                                      color: schemeTokens.foreground,
                                    }}
                                  >
                                    {item.label}
                                  </TextPrimitive>
                                )}
                                {item.description !== undefined &&
                                isSearching &&
                                entry.descriptionQueries.length > 0 ? (
                                  <Highlight
                                    queries={entry.descriptionQueries}
                                    style={{
                                      fontFamily,
                                      fontSize: tokens.typography.xs.fontSize,
                                      color: schemeTokens.foregroundMuted,
                                    }}
                                    testId={
                                      props.testId !== undefined
                                        ? `${props.testId}-highlight-desc-${item.id}`
                                        : undefined
                                    }
                                    text={item.description}
                                    tone="brand"
                                  />
                                ) : null}
                                {item.description !== undefined &&
                                (!isSearching || entry.descriptionQueries.length === 0) ? (
                                  <TextPrimitive
                                    as="span"
                                    style={{
                                      fontFamily,
                                      fontSize: tokens.typography.xs.fontSize,
                                      color: schemeTokens.foregroundMuted,
                                    }}
                                  >
                                    {item.description}
                                  </TextPrimitive>
                                ) : null}
                              </TextPrimitive>
                            </TextPrimitive>

                            <TextPrimitive
                              as="span"
                              style={{
                                display: "inline-flex",
                                flexDirection: "row",
                                alignItems: "center",
                                gap: tokens.spacing["2"] ?? 8,
                                flexShrink: 0,
                              }}
                            >
                              {isRecent ? (
                                <TextPrimitive
                                  as="span"
                                  style={{
                                    fontFamily,
                                    fontSize: tokens.typography.xs.fontSize,
                                    color: schemeTokens.foregroundMuted,
                                  }}
                                >
                                  {messages.recent}
                                </TextPrimitive>
                              ) : null}
                              {shortcutKeys.length > 0 ? (
                                <Kbd
                                  keys={shortcutKeys}
                                  size="xs"
                                  testId={
                                    props.testId !== undefined
                                      ? `${props.testId}-shortcut-${item.id}`
                                      : undefined
                                  }
                                />
                              ) : null}
                              {hasSubpage ? (
                                <Icon
                                  color={schemeTokens.foregroundMuted}
                                  mirrorInRtl
                                  name="chevron-right"
                                  size="sm"
                                />
                              ) : null}
                            </TextPrimitive>
                          </PressablePrimitive>
                        </StaggeredPaletteRow>
                      </Fragment>
                    );
                  })
                )}
              </Box>

              {/* The keys that it explains are missing while the keyboard of a phone is open. */}
              {keyboardHeight > 0 ? null : (
                <Box
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    flexShrink: 0,
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: tokens.spacing["3"] ?? 12,
                    paddingInline: tokens.spacing["3.5"] ?? 14,
                    paddingBlock: tokens.spacing["2"] ?? 8,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-footer` : undefined}
                >
                  <Box
                    style={{
                      display: "inline-flex",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: tokens.spacing["1.5"] ?? 6,
                    }}
                  >
                    <Kbd keys={["↑", "↓"]} size="xs" />
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        color: schemeTokens.foregroundMuted,
                      }}
                    >
                      {messages.navigate}
                    </TextPrimitive>
                  </Box>
                  <Box
                    style={{
                      display: "inline-flex",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: tokens.spacing["1.5"] ?? 6,
                    }}
                  >
                    <Kbd keys={["↵"]} size="xs" />
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        color: schemeTokens.foregroundMuted,
                      }}
                    >
                      {messages.select}
                    </TextPrimitive>
                  </Box>
                  <Box
                    style={{
                      display: "inline-flex",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: tokens.spacing["1.5"] ?? 6,
                    }}
                  >
                    <Kbd keys={["Esc"]} size="xs" />
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        color: schemeTokens.foregroundMuted,
                      }}
                    >
                      {messages.close}
                    </TextPrimitive>
                  </Box>
                </Box>
              )}
            </SurfaceFrame>
          </Box>
        </FocusScopePrimitive>
      </Box>
    </PortalPrimitive>
  );
}
