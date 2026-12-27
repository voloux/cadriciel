import {
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";

import { RichTextBlockFactory, RichTextListNumbering, WebStyleNormalizer } from "@voloux/ui/core";
import { VolouxContext } from "@voloux/ui/surface";

import { RichTextBlockElementCacheController } from "../controllers/rich_text_block_element_cache_controller.js";
import { RichTextDomInputController } from "../controllers/rich_text_dom_input_controller.web.js";
import { RichTextInputStyleResolver } from "../styles/rich_text_input_style_resolver.js";
import { RichTextBlockView } from "./RichTextBlockView.js";

import type { CSSProperties, ReactElement } from "react";

import type { RichTextEngineState } from "@voloux/ui/core";

import type { RichTextInputPrimitiveProps } from "../types/rich_text_input_primitive_props.js";

/**
 * The WYSIWYG rich text surface for web and Electron: a `contentEditable` region React renders from
 * the engine's document model. Edits are intercepted at `beforeinput` and applied to the model, so
 * the formatting the user sees is always exactly what the Markdown value holds.
 */
export function RichTextInputPrimitive(props: RichTextInputPrimitiveProps): ReactElement {
  const {
    controller,
    theme,
    handleRef,
    placeholder,
    minHeight,
    maxHeight,
    style,
    onKeyDown,
    onLinkActivate,
    onFocus,
    onBlur,
    autoFocus,
  } = props;

  const scrollbar = useContext(VolouxContext)?.config.layout.scrollbar;
  const subscribe = useCallback(
    (listener: () => void): (() => void) => controller.subscribe(listener),
    [controller],
  );
  const getSnapshot = useCallback(
    (): Readonly<RichTextEngineState> => controller.getState(),
    [controller],
  );
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  // oxlint-disable-next-line react/hook-use-state -- the DOM bridge is created once per mount.
  const [dom] = useState(() => new RichTextDomInputController(controller));
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const lastRevision = useRef(state.revision);

  useLayoutEffect(() => {
    dom.sync(controller, { onKeyDown, onLinkActivate, flush: flushSync });
  }, [controller, dom, onKeyDown, onLinkActivate]);

  useEffect(() => (root === null ? undefined : dom.attach(root)), [dom, root]);

  useLayoutEffect(() => {
    const revisionChanged = lastRevision.current !== state.revision;
    lastRevision.current = state.revision;
    dom.syncDomSelection(revisionChanged);
  }, [dom, state.document, state.selection, state.renderKey, state.composing, state.revision]);

  useImperativeHandle(
    handleRef,
    () => ({
      focus: (): void => {
        dom.focus();
      },
      blur: (): void => {
        dom.blur();
      },
    }),
    [dom],
  );

  useEffect(() => {
    if (autoFocus === true && root !== null) {
      dom.focus();
    }
  }, [autoFocus, dom, root]);

  const editable = !state.disabled && !state.readOnly;
  const handleToggleTask = useCallback(
    (index: number): void => {
      controller.toggleTask(index);
    },
    [controller],
  );

  // oxlint-disable-next-line react/hook-use-state -- the element cache lives for the whole mount.
  const [blockCache] = useState(() => new RichTextBlockElementCacheController());

  const content = useMemo(() => {
    // Unchanged blocks reuse their previous element so React skips them while the user types.
    blockCache.prepare([theme, editable, handleToggleTask, state.renderKey]);
    const numbers = RichTextListNumbering.compute(state.document);
    const nodes: ReactElement[] = [];
    let group: ReactElement[] | null = null;
    let groupKey = "";
    for (const [index, block] of state.document.blocks.entries()) {
      const number = numbers[index] ?? 1;
      const isFirst = index === 0;
      const key = `${block.id}:${String(state.renderKey)}`;
      const element = blockCache.resolve(block, index, number, isFirst, () => (
        <RichTextBlockView
          block={block}
          editable={editable}
          index={index}
          isFirst={isFirst}
          key={key}
          number={number}
          onToggleTask={handleToggleTask}
          theme={theme}
        />
      ));
      if (RichTextBlockFactory.isList(block.type)) {
        if (group === null) {
          group = [];
          groupKey = key;
        }
        group.push(element);
        continue;
      }
      if (group !== null) {
        nodes.push(
          <ul key={`list:${groupKey}`} style={RichTextInputStyleResolver.listGroupStyle()}>
            {group}
          </ul>,
        );
        group = null;
      }
      nodes.push(element);
    }
    if (group !== null) {
      nodes.push(
        <ul key={`list:${groupKey}`} style={RichTextInputStyleResolver.listGroupStyle()}>
          {group}
        </ul>,
      );
    }
    return nodes;
  }, [blockCache, editable, handleToggleTask, state.document, state.renderKey, theme]);

  const rootStyle = useMemo((): CSSProperties => {
    const base = RichTextInputStyleResolver.rootStyle(theme, minHeight, maxHeight, editable);
    return RichTextInputStyleResolver.resolveRootTextSize(
      style === undefined ? base : { ...base, ...WebStyleNormalizer.normalize(style) },
    );
  }, [editable, maxHeight, minHeight, style, theme]);

  const showPlaceholder =
    placeholder !== undefined && placeholder.length > 0 && !state.composing && controller.isEmpty();

  return (
    <div style={RichTextInputStyleResolver.wrapperStyle()}>
      {showPlaceholder ? (
        <div
          aria-hidden="true"
          data-vx-placeholder=""
          style={RichTextInputStyleResolver.placeholderStyle(theme)}
        >
          {placeholder}
        </div>
      ) : null}
      <div
        aria-activedescendant={props.ariaActiveDescendant}
        aria-autocomplete={props.ariaControls === undefined ? undefined : "list"}
        aria-controls={props.ariaControls}
        aria-describedby={props.ariaDescribedBy}
        aria-disabled={state.disabled ? true : undefined}
        aria-invalid={props.ariaInvalid === true ? true : undefined}
        aria-label={props.ariaLabel}
        aria-multiline="true"
        aria-placeholder={placeholder}
        aria-readonly={state.readOnly ? true : undefined}
        aria-required={props.ariaRequired === true ? true : undefined}
        autoCapitalize="sentences"
        contentEditable={editable}
        data-testid={props.testId}
        data-vx-rich-text-root=""
        data-vx-scrollbar={scrollbar}
        id={props.id}
        onBlur={onBlur}
        onFocus={onFocus}
        ref={setRoot}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a rich contentEditable region cannot be a native textarea.
        role="textbox"
        spellCheck={props.spellCheck !== false}
        style={rootStyle}
        suppressContentEditableWarning
        tabIndex={state.disabled ? -1 : 0}
        translate="no"
      >
        {content}
      </div>
    </div>
  );
}
