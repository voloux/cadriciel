import { useCallback, useContext, useId, useMemo, useRef, useSyncExternalStore } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, RichTextInputPrimitive, richTextInputMode } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import { InputSurfaceStyleResolver, PaintStyleResolver, toIdPart } from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { defaultSlashCommands } from "../constants/default_slash_commands.js";
import { RichTextEditorController } from "../controllers/rich_text_editor_controller.js";
import { RichTextEditorStyleResolver } from "../styles/rich_text_editor_style_resolver.js";
import { RichTextEditorFooter } from "./RichTextEditorFooter.js";
import { RichTextLinkPanel } from "./RichTextLinkPanel.js";
import { RichTextSlashMenu } from "./RichTextSlashMenu.js";
import { RichTextToolbar } from "./RichTextToolbar.js";

import type { ReactElement } from "react";

import type { RichTextEngineState } from "@voloux/ui/core";
import type { RichTextInputHandle, RichTextInputKeyEvent } from "@voloux/ui/primitives";

import type { RichTextEditorProps } from "../types/rich_text_editor_props.js";
import type { RichTextEditorState } from "../types/rich_text_editor_state.js";
import type { RichTextToolbarActionId } from "../types/rich_text_toolbar_action_id.js";
import type { SlashCommandItem } from "../types/slash_command_item.js";

/**
 * A dependency-free rich text editor that formats as you type. The value is Markdown; on web and
 * Electron the surface is a WYSIWYG document, and on React Native it is live-styled Markdown.
 */
export function RichTextEditor(props: RichTextEditorProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isControlled = props.value !== undefined;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const emphasis = config.defaults.input.emphasis;
  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const fieldFill = given.fill ?? InputSurfaceStyleResolver.resolveFill(config, emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis,
    tone: isInvalid ? "danger" : "neutral",
    fill: fieldFill,
  });
  const inputId = props.id ?? formField?.fieldId ?? `vx-rich-text-${generatedId}`;
  const slashMenuId = `${inputId}-slash-menu`;
  const countId = `${inputId}-count`;
  const showCount = props.showCount === true;
  const showFooter = showCount || props.maxLength !== undefined;
  const describedByIds = [formField?.describedBy, showFooter ? countId : undefined].filter(
    (value): value is string => value !== undefined && value.length > 0,
  );
  const describedBy = describedByIds.length > 0 ? describedByIds.join(" ") : undefined;

  const onChange = useFormFieldChange(props.onChange);
  const [ui, controller] = useMvcController<RichTextEditorState, RichTextEditorController>(
    () =>
      new RichTextEditorController({
        mode: richTextInputMode,
        value: props.value ?? props.defaultValue,
        maxLength: props.maxLength,
        onChange,
      }),
    (instance) => {
      instance.syncOptions({
        controlled: isControlled,
        value: props.value,
        disabled: isDisabled,
        readOnly: isReadOnly,
        invalid: isInvalid,
        maxLength: props.maxLength,
        onChange,
      });
    },
  );

  const engine = controller.engine;
  const subscribeEngine = useCallback(
    (listener: () => void): (() => void) => engine.subscribe(listener),
    [engine],
  );
  const getEngineState = useCallback(
    (): Readonly<RichTextEngineState> => engine.getState(),
    [engine],
  );
  const engineState = useSyncExternalStore(subscribeEngine, getEngineState, getEngineState);
  useFormFieldValue(engine.getMarkdown(), ui.focused);

  const rootRef = useRef<unknown>(null);
  const handleRef = useRef<RichTextInputHandle | null>(null);
  const focusSurface = useCallback((): void => {
    handleRef.current?.focus();
  }, []);

  const theme = useMemo(
    () => RichTextEditorStyleResolver.theme(config, tokens, fieldTokens),
    [config, tokens, fieldTokens],
  );
  const heights = RichTextEditorStyleResolver.surfaceHeights(theme, props.minRows, props.maxRows);
  const actions = useMemo(
    () => RichTextEditorController.toolbarActions(props.toolbar ?? "full"),
    [props.toolbar],
  );
  const slashCommands: readonly SlashCommandItem[] | false =
    props.slashCommands ?? defaultSlashCommands;
  const menu = controller.resolveSlashMenu(engineState, slashCommands);
  const activeOption = menu.open ? menu.items[menu.activeIndex] : undefined;
  const editable = !isDisabled && !isReadOnly;

  const handleKeyDown = useCallback(
    (event: RichTextInputKeyEvent): boolean => controller.handleKeyDown(event, menu),
    [controller, menu],
  );

  const handleAction = useCallback(
    (id: RichTextToolbarActionId): void => {
      if (controller.runAction(id)) {
        focusSurface();
      }
    },
    [controller, focusSurface],
  );

  const handleSlashSelect = useCallback(
    (item: SlashCommandItem): void => {
      controller.runSlashCommand(item);
      focusSurface();
    },
    [controller, focusSurface],
  );

  const handleSlashHighlight = useCallback(
    (index: number): void => {
      controller.setActiveSlashIndex(index, menu.query);
    },
    [controller, menu.query],
  );

  const handleLinkApply = useCallback((): void => {
    if (controller.applyLinkDraft()) {
      focusSurface();
    }
  }, [controller, focusSurface]);

  const handleLinkRemove = useCallback((): void => {
    controller.removeLink();
    focusSurface();
  }, [controller, focusSurface]);

  const handleLinkCancel = useCallback((): void => {
    controller.closeLinkEditor();
    focusSurface();
  }, [controller, focusSurface]);

  const handleLinkEdit = useCallback((): void => {
    controller.openLinkEditor();
  }, [controller]);

  const handleLinkHref = useCallback(
    (href: string): void => {
      controller.updateLinkDraft({ href });
    },
    [controller],
  );

  const handleLinkText = useCallback(
    (text: string): void => {
      controller.updateLinkDraft({ text });
    },
    [controller],
  );

  const { onFocus, onBlur } = props;
  const handleFocus = useCallback((): void => {
    controller.setFocused(true);
    onFocus?.();
  }, [controller, onFocus]);

  const handleBlur = useCallback((): void => {
    controller.setFocused(false);
    onBlur?.();
    formField?.notifyBlur();
  }, [controller, formField, onBlur]);

  const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const rootStyle = useMemo(
    () => RichTextEditorStyleResolver.rootStyle(uiFontFamily, given.outer),
    [uiFontFamily, given.outer],
  );
  const surfaceState = controller.deriveSurfaceState();
  const isBorderless = config.defaults.input.borderless && !isInvalid && !ui.focused;
  const activeHref = ui.focused ? engineState.formatting.link : undefined;

  return (
    <Box ref={rootRef} style={rootStyle} testId={props.testId}>
      <SurfaceFrame
        emphasis={emphasis}
        fill={fieldFill}
        focused={ui.focused}
        invalid={isInvalid}
        radius={InputSurfaceStyleResolver.resolveRadius(tokens, config.defaults.input.shape, true)}
        state={surfaceState}
        style={{
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          borderWidth: isBorderless ? 0 : undefined,
          animation: shakeAnimation,
          ...InputSurfaceStyleResolver.resolveSurfaceStyle(config, schemeTokens, {
            emphasis,
            state: surfaceState,
            invalid: isInvalid,
            borderless: isBorderless,
          }),
          ...given.paint,
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        {actions.length > 0 ? (
          <RichTextToolbar
            actions={actions}
            controller={controller}
            engineState={engineState}
            onAction={handleAction}
            reducedMotion={reducedMotion}
            testId={props.testId}
            uiState={ui}
          />
        ) : null}
        <RichTextLinkPanel
          activeHref={activeHref}
          draft={ui.linkDraft}
          editable={editable}
          onApply={handleLinkApply}
          onCancel={handleLinkCancel}
          onChangeHref={handleLinkHref}
          onChangeText={handleLinkText}
          onEdit={handleLinkEdit}
          onRemove={handleLinkRemove}
          testId={props.testId}
        />
        <RichTextInputPrimitive
          ariaActiveDescendant={
            activeOption === undefined ? undefined : toIdPart(`${slashMenuId}-${activeOption.id}`)
          }
          ariaControls={menu.open ? slashMenuId : undefined}
          ariaDescribedBy={describedBy}
          ariaInvalid={isInvalid}
          ariaLabel={props.ariaLabel ?? "Rich text editor"}
          ariaRequired={formField?.required === true ? true : undefined}
          autoFocus={props.autoFocus}
          controller={engine}
          disabled={isDisabled}
          handleRef={handleRef}
          id={inputId}
          maxHeight={heights.maxHeight}
          minHeight={heights.minHeight}
          onBlur={handleBlur}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          onLinkActivate={props.onLinkActivate}
          placeholder={props.placeholder ?? "Write something, or type / for blocks…"}
          readOnly={isReadOnly}
          spellCheck={props.spellCheck}
          testId={props.testId === undefined ? undefined : `${props.testId}-input`}
          theme={theme}
        />
        {showFooter ? (
          <RichTextEditorFooter
            countId={countId}
            maxLength={props.maxLength}
            showCount={showCount}
            stats={engine.getStats()}
            testId={props.testId}
          />
        ) : null}
      </SurfaceFrame>
      {menu.open ? (
        <RichTextSlashMenu
          anchorRef={rootRef}
          menu={menu}
          menuId={slashMenuId}
          onHighlight={handleSlashHighlight}
          onSelect={handleSlashSelect}
          reducedMotion={reducedMotion}
          testId={props.testId}
        />
      ) : null}
    </Box>
  );
}
