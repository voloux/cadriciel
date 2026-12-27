import { RichTextBlockFactory, RichTextLinkSanitizer } from "@voloux/ui/core";

import { RichTextInputPrimitiveController } from "../controllers/rich_text_input_primitive_controller.js";
import { RichTextInputStyleResolver } from "../styles/rich_text_input_style_resolver.js";

import type { ReactElement, ReactNode } from "react";

import type { RichTextBlockViewProps } from "../types/rich_text_block_view_props.js";

/**
 * Renders one document block for the contentEditable surface. Editable text lives only inside the
 * `[data-vx-content]` element; list markers, checkboxes, and divider rules are non-editable
 * siblings so DOM-to-document offset math stays exact.
 */
export function RichTextBlockView(props: RichTextBlockViewProps): ReactElement {
  const { block, index, number, theme, editable, isFirst, onToggleTask } = props;
  const blockStyle = RichTextInputStyleResolver.blockStyle(
    block.type,
    block.indent,
    theme,
    isFirst,
  );

  if (block.type === "divider") {
    return (
      <div
        contentEditable={false}
        data-vx-block={index}
        data-vx-block-type="divider"
        role="separator"
        style={blockStyle}
      >
        <div style={RichTextInputStyleResolver.dividerLineStyle(theme)} />
      </div>
    );
  }

  const leaves: ReactNode[] = [];
  for (const [spanIndex, span] of block.spans.entries()) {
    const style =
      block.type === "code"
        ? undefined
        : RichTextInputStyleResolver.leafStyle(span.marks, span.link, theme);
    const href = RichTextLinkSanitizer.sanitize(span.link);
    const isCode = block.type !== "code" && span.marks.includes("code");
    const leaf = isCode ? (
      <code
        data-vx-leaf=""
        dir="ltr"
        key={href === undefined ? spanIndex : undefined}
        style={style}
      >
        {span.text}
      </code>
    ) : (
      <span data-vx-leaf="" key={href === undefined ? spanIndex : undefined} style={style}>
        {span.text}
      </span>
    );
    leaves.push(
      href === undefined ? (
        leaf
      ) : (
        <a
          data-vx-link=""
          href={href}
          key={spanIndex}
          rel="noopener noreferrer"
          style={{ color: theme.linkColor }}
          target="_blank"
        >
          {leaf}
        </a>
      ),
    );
  }
  const text = RichTextBlockFactory.textOf(block);
  // An empty block or one ending in a soft break needs a trailing <br> to hold the caret line.
  if (text.length === 0 || text.endsWith("\n")) {
    leaves.push(<br data-vx-sentinel="" key="sentinel" />);
  }

  const contentStyle = RichTextInputStyleResolver.contentStyle(block.type, theme, block.checked);
  let content: ReactElement;
  switch (block.type) {
    case "heading1": {
      content = (
        <h1 data-vx-content="" style={contentStyle}>
          {leaves}
        </h1>
      );
      break;
    }
    case "heading2": {
      content = (
        <h2 data-vx-content="" style={contentStyle}>
          {leaves}
        </h2>
      );
      break;
    }
    case "heading3": {
      content = (
        <h3 data-vx-content="" style={contentStyle}>
          {leaves}
        </h3>
      );
      break;
    }
    case "quote": {
      content = (
        <blockquote data-vx-content="" style={contentStyle}>
          {leaves}
        </blockquote>
      );
      break;
    }
    case "code": {
      content = (
        <pre
          data-vx-code-language={block.language}
          data-vx-content=""
          dir="ltr"
          spellCheck={false}
          style={contentStyle}
        >
          {leaves}
        </pre>
      );
      break;
    }
    case "bullet":
    case "ordered":
    case "task": {
      content = (
        <div data-vx-content="" style={contentStyle}>
          {leaves}
        </div>
      );
      break;
    }
    case "paragraph": {
      content = (
        <p data-vx-content="" style={contentStyle}>
          {leaves}
        </p>
      );
      break;
    }
  }

  const isList = RichTextBlockFactory.isList(block.type);
  let marker: ReactElement | null = null;
  if (block.type === "task") {
    marker = (
      <span
        aria-checked={block.checked}
        aria-label={block.checked ? "Mark task as not done" : "Mark task as done"}
        contentEditable={false}
        data-vx-task-toggle=""
        onClick={() => {
          if (editable) {
            onToggleTask(index);
          }
        }}
        onMouseDown={RichTextInputPrimitiveController.preventDefault}
        role="checkbox"
        style={RichTextInputStyleResolver.checkboxStyle(block.checked, theme, editable)}
        tabIndex={-1}
      >
        {/* In Chrome, the arrow keys would stop before and behind a box that is empty. */}
        <svg
          aria-hidden="true"
          height="70%"
          style={{ opacity: block.checked ? 1 : 0 }}
          viewBox="0 0 16 16"
          width="70%"
        >
          <path
            d="M3.5 8.5l3 3 6-7"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
      </span>
    );
  } else if (block.type === "bullet") {
    marker = (
      <span
        aria-hidden="true"
        contentEditable={false}
        style={RichTextInputStyleResolver.markerStyle(theme)}
      >
        {RichTextInputPrimitiveController.bulletGlyph(block.indent)}
      </span>
    );
  } else if (block.type === "ordered") {
    marker = (
      <span
        aria-hidden="true"
        contentEditable={false}
        style={RichTextInputStyleResolver.markerStyle(theme)}
      >
        {`${String(number)}.`}
      </span>
    );
  }

  if (isList) {
    return (
      <li data-vx-block={index} data-vx-block-type={block.type} style={blockStyle}>
        {marker}
        {content}
      </li>
    );
  }

  return (
    <div data-vx-block={index} data-vx-block-type={block.type} style={blockStyle}>
      {marker}
      {content}
    </div>
  );
}
